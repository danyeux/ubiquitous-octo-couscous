-- Add city-scoped public business discovery backed by physical business locations.
-- Businesses stay brand/account-level; locations are customer-visitable branches.

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.cities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  country_code text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  region text,
  aliases text[] NOT NULL DEFAULT '{}'::text[],
  center_geo_point extensions.geography(Point, 4326),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.cities
  ADD CONSTRAINT cities_pkey PRIMARY KEY (id);

ALTER TABLE public.cities
  ADD CONSTRAINT cities_country_slug_key UNIQUE (country_code, slug);

CREATE TABLE IF NOT EXISTS public.business_locations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  city_id uuid NOT NULL,
  name text,
  status text NOT NULL DEFAULT 'draft'::text,
  address_line1 text NOT NULL,
  address_line2 text,
  region text,
  postal_code text,
  country_code text NOT NULL DEFAULT 'CZ'::text,
  formatted_address text NOT NULL,
  geo_point extensions.geography(Point, 4326),
  geocoding_status text NOT NULL DEFAULT 'pending'::text,
  geocoding_provider text,
  geocoded_at timestamp with time zone,
  google_place_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_pkey PRIMARY KEY (id);

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_business_id_fkey
  FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_city_id_fkey
  FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE RESTRICT;

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_status_check
  CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'paused'::text, 'archived'::text]));

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_geocoding_status_check
  CHECK (geocoding_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text, 'stale'::text]));

ALTER TABLE public.business_locations
  ADD CONSTRAINT business_locations_published_ready_check
  CHECK (
    status <> 'published'::text
    OR (
      length(trim(address_line1)) > 0
      AND length(trim(formatted_address)) > 0
      AND length(trim(country_code)) = 2
      AND geo_point IS NOT NULL
      AND geocoding_status = 'ready'::text
    )
  );

CREATE INDEX IF NOT EXISTS idx_cities_country_slug ON public.cities (country_code, slug);
CREATE INDEX IF NOT EXISTS idx_business_locations_business_status ON public.business_locations (business_id, status);
CREATE INDEX IF NOT EXISTS idx_business_locations_city_status ON public.business_locations (city_id, status);
CREATE INDEX IF NOT EXISTS idx_business_locations_published_city ON public.business_locations (city_id, business_id)
  WHERE status = 'published'::text;
CREATE INDEX IF NOT EXISTS idx_business_locations_geo ON public.business_locations USING gist (geo_point);
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_locations_google_place
  ON public.business_locations (business_id, google_place_id)
  WHERE google_place_id IS NOT NULL;

CREATE TRIGGER set_cities_updated_at
  BEFORE UPDATE ON public.cities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_business_locations_updated_at
  BEFORE UPDATE ON public.business_locations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.cities (country_code, name, slug, aliases, center_geo_point)
VALUES
  ('CZ', 'Prague', 'prague', ARRAY['Praha'], extensions.st_setsrid(extensions.st_point(14.4378, 50.0755), 4326)::extensions.geography),
  ('CZ', 'Brno', 'brno', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(16.6068, 49.1951), 4326)::extensions.geography),
  ('CZ', 'Ostrava', 'ostrava', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(18.2625, 49.8209), 4326)::extensions.geography),
  ('CZ', 'Plzen', 'plzen', ARRAY['Pilsen'], extensions.st_setsrid(extensions.st_point(13.3776, 49.7384), 4326)::extensions.geography),
  ('CZ', 'Liberec', 'liberec', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(15.0562, 50.7663), 4326)::extensions.geography),
  ('CZ', 'Olomouc', 'olomouc', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(17.2518, 49.5938), 4326)::extensions.geography),
  ('CZ', 'Ceske Budejovice', 'ceske-budejovice', ARRAY['Budweis'], extensions.st_setsrid(extensions.st_point(14.4743, 48.9745), 4326)::extensions.geography),
  ('CZ', 'Hradec Kralove', 'hradec-kralove', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(15.8328, 50.2092), 4326)::extensions.geography),
  ('CZ', 'Pardubice', 'pardubice', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(15.7791, 50.0343), 4326)::extensions.geography),
  ('CZ', 'Zlin', 'zlin', ARRAY[]::text[], extensions.st_setsrid(extensions.st_point(17.6660, 49.2244), 4326)::extensions.geography)
ON CONFLICT (country_code, slug) DO UPDATE
SET name = EXCLUDED.name,
    aliases = EXCLUDED.aliases,
    center_geo_point = EXCLUDED.center_geo_point;

CREATE OR REPLACE FUNCTION public.business_has_published_location(
  p_business_id uuid,
  p_city_id uuid DEFAULT NULL::uuid
)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_locations bl
    WHERE bl.business_id = p_business_id
      AND bl.status = 'published'
      AND bl.geo_point IS NOT NULL
      AND (p_city_id IS NULL OR bl.city_id = p_city_id)
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_public_explore_cities()
 RETURNS TABLE(
   city_id uuid,
   name text,
   slug text,
   country_code text,
   region text,
   available_businesses bigint,
   center_lat double precision,
   center_lng double precision
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    c.id AS city_id,
    c.name,
    c.slug,
    c.country_code,
    c.region,
    count(DISTINCT b.id) AS available_businesses,
    extensions.st_y(c.center_geo_point::extensions.geometry) AS center_lat,
    extensions.st_x(c.center_geo_point::extensions.geometry) AS center_lng
  FROM public.cities c
  JOIN public.business_locations bl ON bl.city_id = c.id
  JOIN public.businesses b ON b.id = bl.business_id
  JOIN public.loyalty_programs lp ON lp.business_id = b.id AND lp.is_active = true
  WHERE bl.status = 'published'
    AND bl.geo_point IS NOT NULL
  GROUP BY c.id, c.name, c.slug, c.country_code, c.region, c.center_geo_point
  HAVING count(DISTINCT b.id) > 0
  ORDER BY c.name;
$function$;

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

CREATE OR REPLACE FUNCTION public.get_public_explore_locations_in_view(
  p_city_id uuid,
  p_min_lat double precision,
  p_min_lng double precision,
  p_max_lat double precision,
  p_max_lng double precision,
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 250
)
 RETURNS TABLE(
   location_id uuid,
   business_id uuid,
   business_name text,
   location_name text,
   formatted_address text,
   city_id uuid,
   city_name text,
   lat double precision,
   lng double precision,
   program_id uuid,
   program_type text,
   reward text,
   stamp_target integer,
   card_theme jsonb
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH params AS (
    SELECT
      NULLIF(trim(coalesce(p_search, '')), '') AS search_text,
      LEAST(GREATEST(coalesce(p_limit, 250), 1), 500) AS safe_limit,
      extensions.st_makeenvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326) AS view_box
  )
  SELECT
    bl.id AS location_id,
    b.id AS business_id,
    b.name AS business_name,
    bl.name AS location_name,
    bl.formatted_address,
    c.id AS city_id,
    c.name AS city_name,
    extensions.st_y(bl.geo_point::extensions.geometry) AS lat,
    extensions.st_x(bl.geo_point::extensions.geometry) AS lng,
    lp.id AS program_id,
    lp.program_type,
    lp.reward,
    lp.stamp_target,
    lp.card_theme
  FROM params, public.business_locations bl
  JOIN public.cities c ON c.id = bl.city_id
  JOIN public.businesses b ON b.id = bl.business_id
  JOIN LATERAL (
    SELECT id, program_type, reward, stamp_target, card_theme
    FROM public.loyalty_programs lp
    WHERE lp.business_id = b.id
      AND lp.is_active = true
    ORDER BY lp.created_at ASC, lp.id ASC
    LIMIT 1
  ) lp ON true
  WHERE p_city_id IS NOT NULL
    AND bl.city_id = p_city_id
    AND bl.status = 'published'
    AND bl.geo_point IS NOT NULL
    AND extensions.st_intersects(bl.geo_point::extensions.geometry, params.view_box)
    AND (
      params.search_text IS NULL
      OR b.name ILIKE '%' || params.search_text || '%'
      OR b.description ILIKE '%' || params.search_text || '%'
      OR lp.reward ILIKE '%' || params.search_text || '%'
      OR bl.formatted_address ILIKE '%' || params.search_text || '%'
      OR c.name ILIKE '%' || params.search_text || '%'
    )
  ORDER BY b.name ASC, bl.formatted_address ASC
  LIMIT (SELECT safe_limit FROM params);
$function$;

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
    bl.created_at,
    bl.updated_at
  FROM public.business_locations bl
  JOIN public.cities c ON c.id = bl.city_id
  JOIN public.businesses b ON b.id = bl.business_id
  WHERE bl.business_id = p_business_id
    AND (b.owner_id = (SELECT auth.uid()) OR (SELECT public.is_admin()))
  ORDER BY c.name ASC, bl.formatted_address ASC;
$function$;

CREATE OR REPLACE FUNCTION public.upsert_business_location(
  p_location_id uuid,
  p_business_id uuid,
  p_city_id uuid,
  p_name text,
  p_status text,
  p_address_line1 text,
  p_address_line2 text DEFAULT NULL::text,
  p_region text DEFAULT NULL::text,
  p_postal_code text DEFAULT NULL::text,
  p_country_code text DEFAULT 'CZ'::text,
  p_formatted_address text DEFAULT NULL::text,
  p_lat double precision DEFAULT NULL::double precision,
  p_lng double precision DEFAULT NULL::double precision
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_location_id uuid;
  v_geo_point extensions.geography(Point, 4326);
  v_geocoding_status text;
  v_formatted_address text;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = p_business_id
      AND (b.owner_id = (SELECT auth.uid()) OR (SELECT public.is_admin()))
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.cities WHERE id = p_city_id) THEN
    RAISE EXCEPTION 'Unsupported city';
  END IF;

  IF p_status IS NULL OR p_status <> ALL (ARRAY['draft'::text, 'published'::text, 'paused'::text, 'archived'::text]) THEN
    RAISE EXCEPTION 'Unsupported location status';
  END IF;

  IF p_address_line1 IS NULL OR length(trim(p_address_line1)) = 0 THEN
    RAISE EXCEPTION 'Address is required';
  END IF;

  IF p_country_code IS NULL OR length(trim(p_country_code)) <> 2 THEN
    RAISE EXCEPTION 'Country code is required';
  END IF;

  IF (p_lat IS NULL) <> (p_lng IS NULL) THEN
    RAISE EXCEPTION 'Latitude and longitude must be provided together';
  END IF;

  IF p_lat IS NOT NULL AND (p_lat < -90 OR p_lat > 90 OR p_lng < -180 OR p_lng > 180) THEN
    RAISE EXCEPTION 'Invalid coordinates';
  END IF;

  IF p_lat IS NOT NULL THEN
    v_geo_point := extensions.st_setsrid(extensions.st_point(p_lng, p_lat), 4326)::extensions.geography;
    v_geocoding_status := 'ready';
  ELSE
    v_geo_point := NULL;
    v_geocoding_status := 'pending';
  END IF;

  v_formatted_address := NULLIF(trim(coalesce(p_formatted_address, '')), '');
  IF v_formatted_address IS NULL THEN
    v_formatted_address := trim(concat_ws(', ', NULLIF(trim(p_address_line1), ''), NULLIF(trim(p_postal_code), '')));
  END IF;

  IF p_status = 'published' AND v_geo_point IS NULL THEN
    RAISE EXCEPTION 'Published locations require coordinates';
  END IF;

  IF p_location_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.business_locations bl
      WHERE bl.id = p_location_id
        AND bl.business_id = p_business_id
    ) THEN
      RAISE EXCEPTION 'Location not found';
    END IF;

    UPDATE public.business_locations
    SET city_id = p_city_id,
        name = NULLIF(trim(coalesce(p_name, '')), ''),
        status = p_status,
        address_line1 = trim(p_address_line1),
        address_line2 = NULLIF(trim(coalesce(p_address_line2, '')), ''),
        region = NULLIF(trim(coalesce(p_region, '')), ''),
        postal_code = NULLIF(trim(coalesce(p_postal_code, '')), ''),
        country_code = upper(trim(p_country_code)),
        formatted_address = v_formatted_address,
        geo_point = v_geo_point,
        geocoding_status = v_geocoding_status,
        geocoded_at = CASE WHEN v_geocoding_status = 'ready' THEN now() ELSE NULL END
    WHERE id = p_location_id
    RETURNING id INTO v_location_id;
  ELSE
    INSERT INTO public.business_locations (
      business_id,
      city_id,
      name,
      status,
      address_line1,
      address_line2,
      region,
      postal_code,
      country_code,
      formatted_address,
      geo_point,
      geocoding_status,
      geocoded_at
    ) VALUES (
      p_business_id,
      p_city_id,
      NULLIF(trim(coalesce(p_name, '')), ''),
      p_status,
      trim(p_address_line1),
      NULLIF(trim(coalesce(p_address_line2, '')), ''),
      NULLIF(trim(coalesce(p_region, '')), ''),
      NULLIF(trim(coalesce(p_postal_code, '')), ''),
      upper(trim(p_country_code)),
      v_formatted_address,
      v_geo_point,
      v_geocoding_status,
      CASE WHEN v_geocoding_status = 'ready' THEN now() ELSE NULL END
    )
    RETURNING id INTO v_location_id;
  END IF;

  RETURN v_location_id;
END;
$function$;

ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view supported cities"
  ON public.cities FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can manage cities"
  ON public.cities FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "Public can view published business locations"
  ON public.business_locations FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'::text
    AND geo_point IS NOT NULL
    AND public.business_has_active_program(business_id)
  );

CREATE POLICY "Business owners can manage own locations"
  ON public.business_locations FOR ALL
  TO authenticated
  USING (
    business_id IN (
      SELECT b.id FROM public.businesses b WHERE b.owner_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT b.id FROM public.businesses b WHERE b.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Admins can manage all business locations"
  ON public.business_locations FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
