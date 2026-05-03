-- Make Google Places city resolution explicit and auditable.
--
-- The first onboarding pass treated every NULL city match as
-- CITY_UNSUPPORTED. That made real infrastructure/configuration failures look
-- like user-facing unsupported-city errors. This migration adds a structured
-- resolver used by API routes, keeps the original uuid-only matcher for SQL
-- invariants, and stores postal_town separately from locality.

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

ALTER TABLE public.business_locations
  ADD COLUMN IF NOT EXISTS postal_town text;

-- Add exact aliases for common Google address-component variants. Keep this
-- list conservative: exact normalized aliases are safer than fuzzy matching
-- because a wrong city_id changes Explore visibility.
UPDATE public.cities c
SET aliases = (
  SELECT ARRAY(
    SELECT DISTINCT alias
    FROM unnest(c.aliases || v.extra_aliases) alias
    WHERE alias IS NOT NULL AND length(trim(alias)) > 0
    ORDER BY alias
  )
)
FROM (
  VALUES
    ('CZ', 'prague', ARRAY['Praha', 'Hlavní město Praha', 'Hlavni mesto Praha']::text[]),
    ('CZ', 'brno', ARRAY['Brno-město', 'Brno-mesto', 'Okres Brno-město', 'Okres Brno-mesto', 'Brno-City District']::text[]),
    ('CZ', 'plzen', ARRAY['Plzeň', 'Pilsen']::text[]),
    ('CZ', 'ceske-budejovice', ARRAY['České Budějovice', 'Ceske Budejovice', 'Budweis']::text[]),
    ('CZ', 'hradec-kralove', ARRAY['Hradec Králové', 'Hradec Kralove']::text[]),
    ('CZ', 'zlin', ARRAY['Zlín', 'Zlin']::text[])
) AS v(country_code, slug, extra_aliases)
WHERE c.country_code = v.country_code
  AND c.slug = v.slug;

CREATE OR REPLACE FUNCTION public.resolve_city_for_place(
  p_country_code text,
  p_locality text,
  p_postal_town text,
  p_admin_area_level_2 text
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH input AS (
    SELECT upper(NULLIF(trim(coalesce(p_country_code, '')), '')) AS country_code
  ), candidates AS (
    SELECT
      v.ordinal,
      v.source,
      trim(v.raw_value) AS raw_value,
      extensions.unaccent(lower(trim(v.raw_value))) AS needle
    FROM (
      VALUES
        (1, 'locality'::text, p_locality),
        (2, 'postal_town'::text, p_postal_town),
        (3, 'admin_area_level_2'::text, p_admin_area_level_2)
    ) AS v(ordinal, source, raw_value)
    WHERE v.raw_value IS NOT NULL
      AND length(trim(v.raw_value)) > 0
  ), matches AS (
    SELECT
      c.id,
      c.name,
      c.slug,
      candidates.source,
      candidates.raw_value,
      candidates.ordinal
    FROM input
    JOIN public.cities c ON c.country_code = input.country_code
    JOIN candidates ON (
      extensions.unaccent(lower(c.name)) = candidates.needle
      OR EXISTS (
        SELECT 1
        FROM unnest(c.aliases) a
        WHERE extensions.unaccent(lower(a)) = candidates.needle
      )
    )
    ORDER BY candidates.ordinal ASC, c.name ASC
    LIMIT 1
  )
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'city_id', matches.id,
        'city_name', matches.name,
        'city_slug', matches.slug,
        'matched_source', matches.source,
        'matched_input', matches.raw_value
      )
      FROM matches
    ),
    jsonb_build_object(
      'city_id', NULL,
      'city_name', NULL,
      'city_slug', NULL,
      'matched_source', NULL,
      'matched_input', NULL
    )
  );
$function$;

REVOKE ALL ON FUNCTION public.resolve_city_for_place(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_city_for_place(text, text, text, text) TO authenticated, service_role;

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
  SELECT NULLIF(
    public.resolve_city_for_place(
      p_country_code,
      p_locality,
      p_postal_town,
      p_admin_area_level_2
    )->>'city_id',
    ''
  )::uuid;
$function$;

REVOKE ALL ON FUNCTION public.match_city_for_place(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_city_for_place(text, text, text, text) TO authenticated, service_role;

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
  p_postal_town text,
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

  v_city_id := public.match_city_for_place(
    v_country,
    p_locality,
    p_postal_town,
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
    postal_town,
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
    NULLIF(trim(coalesce(p_postal_town, '')), ''),
    NULLIF(trim(coalesce(p_admin_area_level_2, '')), '')
  );

  RETURN v_business_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_business_onboarding(
  text, text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text, text,
  double precision, double precision
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding(
  text, text, text, text, text, text,
  text, text, text, text,
  text, text, text, text, text, text, text, text,
  double precision, double precision
) TO authenticated;
