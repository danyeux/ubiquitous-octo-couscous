-- Surface businesses.logo_url through the public Explore RPC so the mobile
-- Explore list card and shop detail can render the business identity image
-- (with deterministic-initials fallback) instead of a generic shop icon.
--
-- See Decision 019 — `logo_url` is the single source of truth for business
-- identity; this RPC just had not been updated to project it through yet.

DROP FUNCTION IF EXISTS public.get_public_explore_businesses(uuid, text, double precision, double precision, integer, integer);

CREATE OR REPLACE FUNCTION public.get_public_explore_businesses(
  p_city_id uuid,
  p_search text DEFAULT NULL::text,
  p_lat double precision DEFAULT NULL::double precision,
  p_lng double precision DEFAULT NULL::double precision,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
 RETURNS TABLE(
   business_id uuid,
   name text,
   description text,
   slug text,
   logo_url text,
   program_id uuid,
   program_type text,
   reward text,
   stamp_target integer,
   card_theme jsonb,
   location_count bigint,
   city_id uuid,
   city_name text,
   representative_location_id uuid,
   representative_location_name text,
   representative_address text,
   representative_lat double precision,
   representative_lng double precision,
   distance_meters double precision
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH params AS (
    SELECT
      NULLIF(trim(coalesce(p_search, '')), '') AS search_text,
      CASE
        WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
          THEN extensions.st_setsrid(extensions.st_point(p_lng, p_lat), 4326)::extensions.geography
        ELSE NULL::extensions.geography
      END AS user_point,
      LEAST(GREATEST(coalesce(p_limit, 50), 1), 100) AS safe_limit,
      GREATEST(coalesce(p_offset, 0), 0) AS safe_offset
  ), city_locations AS (
    SELECT
      bl.*,
      c.name AS city_name,
      CASE
        WHEN params.user_point IS NOT NULL AND bl.geo_point IS NOT NULL
          THEN extensions.st_distance(bl.geo_point, params.user_point)
        ELSE NULL::double precision
      END AS distance_meters,
      count(*) OVER (PARTITION BY bl.business_id) AS location_count
    FROM params, public.business_locations bl
    JOIN public.cities c ON c.id = bl.city_id
    WHERE p_city_id IS NOT NULL
      AND bl.city_id = p_city_id
      AND bl.status = 'published'
      AND bl.geo_point IS NOT NULL
  ), ranked_locations AS (
    SELECT
      city_locations.*,
      row_number() OVER (
        PARTITION BY city_locations.business_id
        ORDER BY city_locations.distance_meters ASC NULLS LAST, city_locations.formatted_address ASC, city_locations.id ASC
      ) AS location_rank
    FROM city_locations
  ), visible_businesses AS (
    SELECT
      b.id AS business_id,
      b.name,
      b.description,
      b.slug,
      b.logo_url,
      lp.id AS program_id,
      lp.program_type,
      lp.reward,
      lp.stamp_target,
      lp.card_theme,
      rl.location_count,
      rl.city_id,
      rl.city_name,
      rl.id AS representative_location_id,
      rl.name AS representative_location_name,
      rl.formatted_address AS representative_address,
      extensions.st_y(rl.geo_point::extensions.geometry) AS representative_lat,
      extensions.st_x(rl.geo_point::extensions.geometry) AS representative_lng,
      rl.distance_meters
    FROM ranked_locations rl
    JOIN public.businesses b ON b.id = rl.business_id
    JOIN LATERAL (
      SELECT id, program_type, reward, stamp_target, card_theme
      FROM public.loyalty_programs lp
      WHERE lp.business_id = b.id
        AND lp.is_active = true
      ORDER BY lp.created_at ASC, lp.id ASC
      LIMIT 1
    ) lp ON true
    WHERE rl.location_rank = 1
  )
  SELECT
    vb.business_id,
    vb.name,
    vb.description,
    vb.slug,
    vb.logo_url,
    vb.program_id,
    vb.program_type,
    vb.reward,
    vb.stamp_target,
    vb.card_theme,
    vb.location_count,
    vb.city_id,
    vb.city_name,
    vb.representative_location_id,
    vb.representative_location_name,
    vb.representative_address,
    vb.representative_lat,
    vb.representative_lng,
    vb.distance_meters
  FROM params, visible_businesses vb
  WHERE params.search_text IS NULL
    OR vb.name ILIKE '%' || params.search_text || '%'
    OR vb.description ILIKE '%' || params.search_text || '%'
    OR vb.reward ILIKE '%' || params.search_text || '%'
    OR vb.city_name ILIKE '%' || params.search_text || '%'
    OR vb.representative_address ILIKE '%' || params.search_text || '%'
  ORDER BY vb.distance_meters ASC NULLS LAST, vb.name ASC
  LIMIT (SELECT safe_limit FROM params)
  OFFSET (SELECT safe_offset FROM params);
$function$;

REVOKE ALL ON FUNCTION public.get_public_explore_businesses(uuid, text, double precision, double precision, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_explore_businesses(uuid, text, double precision, double precision, integer, integer) TO anon, authenticated;
