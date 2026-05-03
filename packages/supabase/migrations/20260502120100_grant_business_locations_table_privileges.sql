-- The original business_locations migration only granted EXECUTE on its
-- SECURITY DEFINER RPCs and forgot the standard supabase table grants.
-- That breaks any code path that touches the table via PostgREST (including
-- service_role REST writes from our photo-cache backfill and the
-- onboarding/add-place photo_url update).
--
-- RLS still gates rows for anon/authenticated; service_role bypasses RLS.
-- This brings business_locations in line with `businesses`.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_locations TO service_role;
GRANT SELECT ON TABLE public.business_locations TO anon;
