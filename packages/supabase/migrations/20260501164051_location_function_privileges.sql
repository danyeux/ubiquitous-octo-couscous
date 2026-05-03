-- Tighten execute grants for location/city RPCs created by the Explore and
-- onboarding migrations. Public Explore RPCs remain callable by anon users;
-- dashboard/admin mutation and admin-read RPCs are authenticated only.

REVOKE ALL ON FUNCTION public.get_business_locations_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_business_locations_admin(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.upsert_business_location(
  uuid, uuid, uuid, text, text, text, text, text, text, text, text,
  double precision, double precision
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_business_location(
  uuid, uuid, uuid, text, text, text, text, text, text, text, text,
  double precision, double precision
) TO authenticated;

REVOKE ALL ON FUNCTION public.business_has_published_location(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.business_has_published_location(uuid, uuid) TO authenticated, service_role;

-- These are intentionally public read RPCs for mobile Explore/shop pages.
REVOKE ALL ON FUNCTION public.get_public_explore_cities() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_explore_cities() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_explore_businesses(
  uuid, text, double precision, double precision, integer, integer
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_explore_businesses(
  uuid, text, double precision, double precision, integer, integer
) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_explore_locations_in_view(
  uuid, double precision, double precision, double precision, double precision, text, integer
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_explore_locations_in_view(
  uuid, double precision, double precision, double precision, double precision, text, integer
) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_business_locations(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_locations(uuid, uuid) TO anon, authenticated;
