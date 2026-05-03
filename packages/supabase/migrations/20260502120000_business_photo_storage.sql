-- Persist Google Place photos to Supabase Storage so we stop billing Google
-- for the same bytes on every page load. The bucket is public-read; uploads
-- happen server-side via the service-role key (RLS default-deny on
-- storage.objects, no permissive write policy = clients can't upload).

-- 1. Bucket -----------------------------------------------------------------

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'business-photos',
  'business-photos',
  true,                               -- public read; <img src> hits CDN, no auth
  5 * 1024 * 1024,                    -- 5 MB cap (Google photos are ~50-150 KB)
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Columns ----------------------------------------------------------------

ALTER TABLE public.business_locations
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS photo_cached_at timestamptz;

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS avatar_cached_at timestamptz;

-- 3. Admin RPC: surface photo_url to the dashboard --------------------------
-- Source today: 20260501171928_google_place_location_management.sql
-- DROP first: Postgres won't change RETURNS TABLE shape via CREATE OR REPLACE.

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
   photo_url text,
   photo_cached_at timestamptz,
   created_at timestamptz,
   updated_at timestamptz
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
    bl.photo_url,
    bl.photo_cached_at,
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

-- 4. Public RPC: surface photo_url to anon Explore --------------------------
-- Source today: 20260501163747_business_locations_and_city_explore.sql

DROP FUNCTION IF EXISTS public.get_public_business_locations(uuid, uuid);

CREATE OR REPLACE FUNCTION public.get_public_business_locations(
  p_business_id uuid,
  p_city_id uuid DEFAULT NULL::uuid
)
 RETURNS TABLE(
   location_id uuid,
   business_id uuid,
   city_id uuid,
   city_name text,
   location_name text,
   formatted_address text,
   lat double precision,
   lng double precision,
   photo_url text,
   is_selected_city boolean
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    bl.id AS location_id,
    bl.business_id,
    bl.city_id,
    c.name AS city_name,
    bl.name AS location_name,
    bl.formatted_address,
    extensions.st_y(bl.geo_point::extensions.geometry) AS lat,
    extensions.st_x(bl.geo_point::extensions.geometry) AS lng,
    bl.photo_url,
    p_city_id IS NOT NULL AND bl.city_id = p_city_id AS is_selected_city
  FROM public.business_locations bl
  JOIN public.cities c ON c.id = bl.city_id
  WHERE bl.business_id = p_business_id
    AND bl.status = 'published'
    AND bl.geo_point IS NOT NULL
    AND public.business_has_active_program(bl.business_id)
  ORDER BY
    CASE WHEN p_city_id IS NOT NULL AND bl.city_id = p_city_id THEN 0 ELSE 1 END,
    c.name ASC,
    bl.formatted_address ASC;
$function$;
