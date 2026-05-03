-- Google-place-only location management for dashboard Settings.
-- Manual address/coordinate editing is removed from the UI; this RPC is the
-- trusted backend path for adding additional customer-visitable places.

DROP FUNCTION IF EXISTS public.get_business_locations_admin(uuid);

CREATE OR REPLACE FUNCTION public.get_business_locations_admin(p_business_id uuid)
 RETURNS TABLE(
   id uuid,
   business_id uuid,
   city_id uuid,
   city_name text,
   name text,
   status text,
   address_line1 text,
   address_line2 text,
   region text,
   postal_code text,
   country_code text,
   formatted_address text,
   geocoding_status text,
   latitude double precision,
   longitude double precision,
   google_place_id text,
   google_place_resource_name text,
   google_place_display_name text,
   google_maps_uri text,
   locality text,
   postal_town text,
   admin_area_level_2 text,
   created_at timestamp with time zone,
   updated_at timestamp with time zone
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    bl.id,
    bl.business_id,
    bl.city_id,
    c.name AS city_name,
    bl.name,
    bl.status,
    bl.address_line1,
    bl.address_line2,
    bl.region,
    bl.postal_code,
    bl.country_code,
    bl.formatted_address,
    bl.geocoding_status,
    CASE WHEN bl.geo_point IS NULL THEN NULL ELSE extensions.st_y(bl.geo_point::extensions.geometry) END AS latitude,
    CASE WHEN bl.geo_point IS NULL THEN NULL ELSE extensions.st_x(bl.geo_point::extensions.geometry) END AS longitude,
    bl.google_place_id,
    bl.google_place_resource_name,
    bl.google_place_display_name,
    bl.google_maps_uri,
    bl.locality,
    bl.postal_town,
    bl.admin_area_level_2,
    bl.created_at,
    bl.updated_at
  FROM public.business_locations bl
  JOIN public.cities c ON c.id = bl.city_id
  JOIN public.businesses b ON b.id = bl.business_id
  WHERE bl.business_id = p_business_id
    AND (b.owner_id = (SELECT auth.uid()) OR (SELECT public.is_admin()))
  ORDER BY bl.created_at ASC, bl.id ASC;
$function$;

REVOKE ALL ON FUNCTION public.get_business_locations_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_business_locations_admin(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.add_business_google_place_location(
  p_google_place_id text,
  p_google_place_resource_name text,
  p_google_place_display_name text,
  p_google_maps_uri text,
  p_country text,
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
  v_existing_location_id uuid;
  v_existing_business_id uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_business_id
  FROM public.businesses
  WHERE owner_id = v_user_id
  FOR UPDATE;

  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Business not found' USING ERRCODE = '42501';
  END IF;

  IF p_country IS NULL OR length(trim(p_country)) <> 2 THEN
    RAISE EXCEPTION 'Country code must be 2 characters' USING ERRCODE = '22023';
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

  SELECT bl.id, bl.business_id
  INTO v_existing_location_id, v_existing_business_id
  FROM public.business_locations bl
  WHERE bl.google_place_id = p_google_place_id
    AND bl.status <> 'archived'
  LIMIT 1;

  IF v_existing_location_id IS NOT NULL THEN
    IF v_existing_business_id = v_business_id THEN
      RETURN v_existing_location_id;
    END IF;
    RAISE EXCEPTION 'Place already claimed'
      USING ERRCODE = '23505', DETAIL = 'PLACE_ALREADY_CLAIMED';
  END IF;

  INSERT INTO public.business_locations (
    business_id,
    city_id,
    status,
    name,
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
    NULL,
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
  )
  RETURNING id INTO v_existing_location_id;

  RETURN v_existing_location_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.add_business_google_place_location(
  text, text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_business_google_place_location(
  text, text, text, text, text, text, text, text, text, text, text, text, text,
  double precision, double precision
) TO authenticated;
