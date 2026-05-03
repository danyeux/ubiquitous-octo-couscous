-- Unified Google-Places onboarding.
--
-- Replaces the split between `/register` (which embedded business creation) and
-- `/onboarding` (which was a recovery surface) with a single mandatory flow that
-- gates dashboard access for every authenticated web user.
--
-- Onboarding completion is now defined as:
--   businesses.onboarded_at IS NOT NULL
--   AND there exists at least one business_locations row for the business with
--       status = 'published' AND geo_point IS NOT NULL
--
-- This migration:
--   1. Adds the columns we need to track Google place provenance.
--   2. Replaces the per-business unique index on google_place_id with a global
--      partial unique index (no two businesses can claim the same place).
--   3. Adds match_city_for_place() — diacritic-insensitive city resolution.
--   4. Adds complete_business_onboarding() — the new atomic RPC.
--   5. Adds get_auth_context() — single-round-trip auth context for the web app.
--   6. Drops register_business() — superseded; no real users yet, no shim needed.
--   7. Backfills onboarded_at for any existing business that already has a
--      published location, so dev/test accounts aren't bounced through the new
--      flow on next login.

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- 1. Schema additions
-- ---------------------------------------------------------------------------

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS onboarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS avatar_source text,
  ADD COLUMN IF NOT EXISTS avatar_google_place_id text;

ALTER TABLE public.businesses
  DROP CONSTRAINT IF EXISTS businesses_avatar_source_check;
ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_avatar_source_check
  CHECK (avatar_source IS NULL OR avatar_source IN ('google_place', 'custom_upload'));

ALTER TABLE public.business_locations
  ADD COLUMN IF NOT EXISTS google_place_resource_name text,
  ADD COLUMN IF NOT EXISTS google_place_display_name text,
  ADD COLUMN IF NOT EXISTS google_maps_uri text,
  ADD COLUMN IF NOT EXISTS locality text,
  ADD COLUMN IF NOT EXISTS admin_area_level_2 text;

-- ---------------------------------------------------------------------------
-- 2. Constraint changes — global partial unique on google_place_id
-- ---------------------------------------------------------------------------

DROP INDEX IF EXISTS public.idx_business_locations_google_place;

CREATE UNIQUE INDEX IF NOT EXISTS idx_business_locations_google_place_global
  ON public.business_locations (google_place_id)
  WHERE google_place_id IS NOT NULL AND status <> 'archived';

-- ---------------------------------------------------------------------------
-- 3. match_city_for_place — diacritic-insensitive city resolution
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.match_city_for_place(
  p_country_code text,
  p_locality text,
  p_postal_town text,
  p_admin_area_level_2 text
)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH candidates AS (
    SELECT extensions.unaccent(lower(c)) AS needle
    FROM unnest(ARRAY[p_locality, p_postal_town, p_admin_area_level_2]) c
    WHERE c IS NOT NULL AND length(trim(c)) > 0
  )
  SELECT c.id
  FROM public.cities c, candidates
  WHERE c.country_code = upper(p_country_code)
    AND (
      extensions.unaccent(lower(c.name)) = candidates.needle
      OR EXISTS (
        SELECT 1 FROM unnest(c.aliases) a
        WHERE extensions.unaccent(lower(a)) = candidates.needle
      )
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.match_city_for_place(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_city_for_place(text, text, text, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. complete_business_onboarding — atomic RPC for the new flow
-- ---------------------------------------------------------------------------
-- Idempotency boundary: SELECT ... FOR UPDATE on the user's business row (or
-- the absence of one) serializes concurrent submissions from the same account.
-- The pre-check before INSERT distinguishes "same user re-submitting same
-- place" (idempotent return) from "different user already claimed it"
-- (PLACE_ALREADY_CLAIMED). The global partial unique index still catches the
-- TOCTOU race between the pre-check and the INSERT.
--
-- Error codes (mapped by the API route to HTTP):
--   42501  → not authenticated         → 401 UNAUTHORIZED
--   22023  → invalid input             → 400 INVALID_REQUEST
--   P0001  → CITY_UNSUPPORTED detail   → 422 CITY_UNSUPPORTED
--   23505  → unique violation          → 409 PLACE_ALREADY_CLAIMED / BUSINESS_EXISTS

CREATE OR REPLACE FUNCTION public.complete_business_onboarding(
  p_business_name text,
  p_slug text,
  p_country text,
  p_currency text,
  p_timezone text,
  p_avatar_source text,
  p_google_place_id text,
  p_google_place_resource_name text,
  p_google_place_display_name text,
  p_google_maps_uri text,
  p_address_line1 text,
  p_address_line2 text,
  p_postal_code text,
  p_region text,
  p_locality text,
  p_admin_area_level_2 text,
  p_formatted_address text,
  p_lat double precision,
  p_lng double precision
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_business_id uuid;
  v_city_id uuid;
  v_country text;
  v_existing_owner uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_business_name IS NULL OR length(trim(p_business_name)) = 0 THEN
    RAISE EXCEPTION 'Business name is required' USING ERRCODE = '22023';
  END IF;

  IF p_slug IS NULL OR length(trim(p_slug)) = 0 THEN
    RAISE EXCEPTION 'Slug is required' USING ERRCODE = '22023';
  END IF;

  IF p_country IS NULL OR length(trim(p_country)) <> 2 THEN
    RAISE EXCEPTION 'Country code must be 2 characters' USING ERRCODE = '22023';
  END IF;

  IF p_currency IS NULL OR length(trim(p_currency)) <> 3 THEN
    RAISE EXCEPTION 'Currency code must be 3 characters' USING ERRCODE = '22023';
  END IF;

  IF p_address_line1 IS NULL OR length(trim(p_address_line1)) = 0 THEN
    RAISE EXCEPTION 'Address is required' USING ERRCODE = '22023';
  END IF;

  IF p_formatted_address IS NULL OR length(trim(p_formatted_address)) = 0 THEN
    RAISE EXCEPTION 'Formatted address is required' USING ERRCODE = '22023';
  END IF;

  IF p_google_place_id IS NULL OR length(trim(p_google_place_id)) = 0 THEN
    RAISE EXCEPTION 'Google place id is required' USING ERRCODE = '22023';
  END IF;

  IF p_lat IS NULL OR p_lng IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lng < -180 OR p_lng > 180 THEN
    RAISE EXCEPTION 'Invalid coordinates' USING ERRCODE = '22023';
  END IF;

  IF p_avatar_source IS NOT NULL
     AND p_avatar_source NOT IN ('google_place', 'custom_upload') THEN
    RAISE EXCEPTION 'Unsupported avatar source' USING ERRCODE = '22023';
  END IF;

  BEGIN
    PERFORM timezone(p_timezone, now());
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Unsupported timezone' USING ERRCODE = '22023';
  END;

  v_country := upper(trim(p_country));

  -- Resolve city (returns NULL if unsupported).
  v_city_id := public.match_city_for_place(
    v_country,
    p_locality,
    NULL,
    p_admin_area_level_2
  );
  IF v_city_id IS NULL THEN
    RAISE EXCEPTION 'City not supported'
      USING ERRCODE = 'P0001', DETAIL = 'CITY_UNSUPPORTED';
  END IF;

  -- Lock the user's business row (or its absence) to serialize concurrent
  -- onboarding submissions from the same account.
  SELECT id INTO v_business_id
  FROM public.businesses
  WHERE owner_id = v_user_id
  FOR UPDATE;

  IF v_business_id IS NULL THEN
    INSERT INTO public.businesses (
      owner_id,
      name,
      slug,
      country_code,
      currency_code,
      timezone,
      onboarded_at,
      avatar_source,
      avatar_google_place_id
    ) VALUES (
      v_user_id,
      trim(p_business_name),
      trim(p_slug),
      v_country,
      upper(trim(p_currency)),
      p_timezone,
      now(),
      p_avatar_source,
      p_google_place_id
    )
    RETURNING id INTO v_business_id;

    PERFORM public.generate_business_aes_key(v_business_id);
  ELSE
    UPDATE public.businesses SET
      name = trim(p_business_name),
      onboarded_at = COALESCE(onboarded_at, now()),
      avatar_source = p_avatar_source,
      avatar_google_place_id = p_google_place_id,
      updated_at = now()
    WHERE id = v_business_id;
  END IF;

  -- Disambiguate the two ways INSERT can fail on google_place_id uniqueness:
  --   (a) THIS user re-running onboarding with the same place — idempotent
  --       success (their existing location stays as-is).
  --   (b) Different user already claimed the place — explicit
  --       PLACE_ALREADY_CLAIMED error.
  -- The unique index still catches the TOCTOU race after this check; the
  -- caller maps generic 23505 on google_place_id to PLACE_ALREADY_CLAIMED.
  SELECT bl.business_id INTO v_existing_owner
  FROM public.business_locations bl
  WHERE bl.google_place_id = p_google_place_id
    AND bl.status <> 'archived'
  LIMIT 1;

  IF v_existing_owner IS NOT NULL THEN
    IF v_existing_owner = v_business_id THEN
      RETURN v_business_id;
    END IF;
    RAISE EXCEPTION 'Place already claimed'
      USING ERRCODE = '23505', DETAIL = 'PLACE_ALREADY_CLAIMED';
  END IF;

  INSERT INTO public.business_locations (
    business_id,
    city_id,
    status,
    address_line1,
    address_line2,
    region,
    postal_code,
    country_code,
    formatted_address,
    geo_point,
    geocoding_status,
    geocoding_provider,
    geocoded_at,
    google_place_id,
    google_place_resource_name,
    google_place_display_name,
    google_maps_uri,
    locality,
    admin_area_level_2
  ) VALUES (
    v_business_id,
    v_city_id,
    'published',
    trim(p_address_line1),
    NULLIF(trim(coalesce(p_address_line2, '')), ''),
    NULLIF(trim(coalesce(p_region, '')), ''),
    NULLIF(trim(coalesce(p_postal_code, '')), ''),
    v_country,
    trim(p_formatted_address),
    extensions.st_setsrid(extensions.st_point(p_lng, p_lat), 4326)::extensions.geography,
    'ready',
    'google',
    now(),
    p_google_place_id,
    NULLIF(trim(coalesce(p_google_place_resource_name, '')), ''),
    NULLIF(trim(coalesce(p_google_place_display_name, '')), ''),
    NULLIF(trim(coalesce(p_google_maps_uri, '')), ''),
    NULLIF(trim(coalesce(p_locality, '')), ''),
    NULLIF(trim(coalesce(p_admin_area_level_2, '')), '')
  );

  RETURN v_business_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_business_onboarding(
  text, text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text,
  double precision, double precision
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding(
  text, text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text,
  double precision, double precision
) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. get_auth_context — single-round-trip auth context for the web app
-- ---------------------------------------------------------------------------
-- The dashboard layout, proxy gate, and `loadUser()` all need the same
-- {user, business, onboarded?, has_published_location?} shape. Folding the
-- two parallel queries in apps/web/src/lib/auth.ts:34–41 plus the
-- has_business.ts existence check into one round-trip keeps the gate cheap.

CREATE OR REPLACE FUNCTION public.get_auth_context()
 RETURNS TABLE (
   full_name text,
   role text,
   business_id uuid,
   business_name text,
   business_slug text,
   business_description text,
   subscription_tier text,
   business_timezone text,
   onboarded_at timestamptz,
   has_published_location boolean
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    p.full_name,
    p.role,
    b.id AS business_id,
    b.name AS business_name,
    b.slug AS business_slug,
    b.description AS business_description,
    b.subscription_tier,
    b.timezone AS business_timezone,
    b.onboarded_at,
    COALESCE(
      EXISTS (
        SELECT 1
        FROM public.business_locations bl
        WHERE bl.business_id = b.id
          AND bl.status = 'published'
          AND bl.geo_point IS NOT NULL
      ),
      false
    ) AS has_published_location
  FROM public.profiles p
  LEFT JOIN public.businesses b ON b.owner_id = p.id
  WHERE p.id = (SELECT auth.uid());
$function$;

REVOKE ALL ON FUNCTION public.get_auth_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_auth_context() TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Drop register_business — superseded by complete_business_onboarding
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.register_business(text, text, text, text, text);

-- ---------------------------------------------------------------------------
-- 7. Backfill onboarded_at for existing businesses with a published location
-- ---------------------------------------------------------------------------

UPDATE public.businesses b
SET onboarded_at = b.created_at
WHERE b.onboarded_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.business_locations bl
    WHERE bl.business_id = b.id
      AND bl.status = 'published'
      AND bl.geo_point IS NOT NULL
  );
