-- Business logo: single source of truth.
--
-- Drops the four placeholder/cache columns on `businesses` (avatar_source,
-- avatar_google_place_id, avatar_url, avatar_cached_at) — their roles are
-- folded into businesses.logo_url, which becomes the only column the app
-- reads. Adds a new `business-logos` Storage bucket with owner-RLS write so
-- business owners can upload custom logos from Settings. The existing
-- `business-photos` bucket stays as the per-location Google-photo cache.
--
-- Also re-defines:
--   - complete_business_onboarding() — drops p_avatar_source.
--   - get_auth_context()             — adds logo_url to its RETURNS TABLE.
--   - get_visible_stamp_cards()      — drops business_avatar_url
--                                       (added in 20260503130405_card_theme_v2).
--
-- See Decision 019 in docs/ai/10-decisions.md.

-- ---------------------------------------------------------------------------
-- 1. Backfill before dropping: copy avatar_url onto logo_url so the dev
--    businesses keep their seeded Google photo as their logo.
-- ---------------------------------------------------------------------------

UPDATE public.businesses
SET logo_url = avatar_url
WHERE logo_url IS NULL AND avatar_url IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Drop the four placeholder columns and their constraint.
-- ---------------------------------------------------------------------------

ALTER TABLE public.businesses DROP CONSTRAINT IF EXISTS businesses_avatar_source_check;
ALTER TABLE public.businesses
  DROP COLUMN IF EXISTS avatar_source,
  DROP COLUMN IF EXISTS avatar_google_place_id,
  DROP COLUMN IF EXISTS avatar_url,
  DROP COLUMN IF EXISTS avatar_cached_at;

-- ---------------------------------------------------------------------------
-- 3. business-logos Storage bucket — owner-RLS write, public read.
-- ---------------------------------------------------------------------------
--
-- Folder convention: business-logos/{business_id}/logo (stable key, no
-- extension; explicit Content-Type metadata; upsert: true on the client).
-- (storage.foldername(name))[1] is the {business_id} segment.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'business-logos',
  'business-logos',
  true,
  1 * 1024 * 1024,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "business_logos_owner_write" ON storage.objects;
CREATE POLICY "business_logos_owner_write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'business-logos'
    AND (storage.foldername(name))[1]::uuid IN (
      SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "business_logos_owner_update" ON storage.objects;
CREATE POLICY "business_logos_owner_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'business-logos'
    AND (storage.foldername(name))[1]::uuid IN (
      SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "business_logos_owner_delete" ON storage.objects;
CREATE POLICY "business_logos_owner_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'business-logos'
    AND (storage.foldername(name))[1]::uuid IN (
      SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "business_logos_public_read" ON storage.objects;
CREATE POLICY "business_logos_public_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'business-logos');

-- ---------------------------------------------------------------------------
-- 4. complete_business_onboarding() — drop p_avatar_source.
-- ---------------------------------------------------------------------------
-- Source: 20260501163826_unified_onboarding.sql. Re-defined in full here so
-- the new signature (one fewer parameter) replaces the old one cleanly.
-- Drop the old overload first since the parameter list is changing.

DROP FUNCTION IF EXISTS public.complete_business_onboarding(
  text, text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text,
  double precision, double precision
);

CREATE OR REPLACE FUNCTION public.complete_business_onboarding(
  p_business_name text,
  p_slug text,
  p_country text,
  p_currency text,
  p_timezone text,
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

  BEGIN
    PERFORM timezone(p_timezone, now());
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Unsupported timezone' USING ERRCODE = '22023';
  END;

  v_country := upper(trim(p_country));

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
      onboarded_at
    ) VALUES (
      v_user_id,
      trim(p_business_name),
      trim(p_slug),
      v_country,
      upper(trim(p_currency)),
      p_timezone,
      now()
    )
    RETURNING id INTO v_business_id;

    PERFORM public.generate_business_aes_key(v_business_id);
  ELSE
    UPDATE public.businesses SET
      name = trim(p_business_name),
      onboarded_at = COALESCE(onboarded_at, now()),
      updated_at = now()
    WHERE id = v_business_id;
  END IF;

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
  text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text,
  double precision, double precision
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding(
  text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text,
  double precision, double precision
) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. get_auth_context() — add logo_url to RETURNS TABLE.
-- ---------------------------------------------------------------------------
-- Source: 20260501163826_unified_onboarding.sql. DROP first because RETURNS
-- TABLE shape is changing.

DROP FUNCTION IF EXISTS public.get_auth_context();

CREATE OR REPLACE FUNCTION public.get_auth_context()
 RETURNS TABLE (
   full_name text,
   role text,
   business_id uuid,
   business_name text,
   business_slug text,
   business_description text,
   business_logo_url text,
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
    b.logo_url AS business_logo_url,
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
-- 6. get_visible_stamp_cards() — drop business_avatar_url.
-- ---------------------------------------------------------------------------
-- Source: 20260503130405_card_theme_v2.sql. DROP first because RETURNS TABLE
-- shape is changing.

DROP FUNCTION IF EXISTS public.get_visible_stamp_cards(text);

CREATE OR REPLACE FUNCTION public.get_visible_stamp_cards(p_device_id text DEFAULT NULL::text)
 RETURNS TABLE(
   card_id uuid,
   program_id uuid,
   business_id uuid,
   business_name text,
   business_logo_url text,
   reward text,
   current_stamps integer,
   target_stamps integer,
   is_anonymous boolean,
   card_theme jsonb,
   has_available_reward boolean,
   oldest_available_reward_id uuid,
   oldest_available_reward text,
   oldest_available_reward_code text,
   oldest_available_reward_expires_at timestamp with time zone
 )
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH visible_cards AS (
    SELECT
      cc.id,
      cc.program_id,
      lp.business_id,
      b.name AS business_name,
      b.logo_url AS business_logo_url,
      lp.reward,
      cc.current_stamps,
      coalesce(lp.stamp_target, 10) AS target_stamps,
      cc.is_anonymous,
      lp.card_theme
    FROM public.customer_cards cc
    JOIN public.loyalty_programs lp ON lp.id = cc.program_id
    JOIN public.businesses b ON b.id = lp.business_id
    WHERE (
      auth.uid() IS NOT NULL
      AND cc.customer_id = auth.uid()
    )
    OR (
      auth.uid() IS NULL
      AND p_device_id IS NOT NULL
      AND length(trim(p_device_id)) > 0
      AND cc.device_id = p_device_id
      AND cc.is_anonymous = true
    )
  ), ranked_rewards AS (
    SELECT
      r.card_id,
      r.id,
      coalesce(r.reward, lp.reward) AS reward,
      r.reward_code,
      r.expires_at,
      row_number() OVER (PARTITION BY r.card_id ORDER BY r.created_at, r.id) AS rank_order,
      count(*) OVER (PARTITION BY r.card_id) AS available_reward_count
    FROM public.rewards r
    JOIN public.loyalty_programs lp ON lp.id = r.program_id
    WHERE r.status = 'available'
      AND (r.expires_at IS NULL OR r.expires_at > now())
  )
  SELECT
    vc.id AS card_id,
    vc.program_id,
    vc.business_id,
    vc.business_name,
    vc.business_logo_url,
    vc.reward,
    vc.current_stamps,
    vc.target_stamps,
    vc.is_anonymous,
    vc.card_theme,
    coalesce(rr.available_reward_count, 0) > 0 AS has_available_reward,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.id END AS oldest_available_reward_id,
    rr.reward AS oldest_available_reward,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.reward_code END AS oldest_available_reward_code,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.expires_at END AS oldest_available_reward_expires_at
  FROM visible_cards vc
  LEFT JOIN ranked_rewards rr
    ON rr.card_id = vc.id
   AND rr.rank_order = 1;
$function$
;

REVOKE ALL ON FUNCTION public.get_visible_stamp_cards(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_visible_stamp_cards(text) TO anon, authenticated;
