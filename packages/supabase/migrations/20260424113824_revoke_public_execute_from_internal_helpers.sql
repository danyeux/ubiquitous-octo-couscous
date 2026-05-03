-- Follow-up to 20260424130000_lock_down_internal_collection_helpers.sql.
--
-- That migration revoked EXECUTE from the explicit anon / authenticated grants
-- that baseline.sql:2100 installed, but left the implicit PUBLIC grant in
-- place. Postgres's default on CREATE FUNCTION is `GRANT EXECUTE TO PUBLIC`,
-- and PUBLIC is the pseudo-role that includes every role — so anon and
-- authenticated still had EXECUTE via PUBLIC, which kept the internal helpers
-- callable from the API layer (confirmed in the ACL: `=X/postgres` entries).
--
-- Per Supabase best practice[1] and Postgres docs, revoking execution requires
-- revoking from BOTH the specific role AND PUBLIC:
--
--   revoke execute on function foo from public;   -- strip the default grant
--   revoke execute on function foo from anon;     -- strip any explicit grant
--
-- This migration adds the missing `FROM public` step for the three internal
-- helpers. Explicit grants (service_role, postgres, and for redeem_reward
-- also `authenticated`) persist — PostgREST's `service_role` path into the
-- edge function _shared/process-event.ts keeps working, the mobile redeem
-- flow keeps working, and the SQL-internal reconcile_device_on_auth →
-- merge_trusted_device_cards chain still runs as the `postgres` definer.
--
-- [1] https://supabase.com/docs/guides/database/functions#function-privileges

REVOKE EXECUTE ON FUNCTION public.merge_trusted_device_cards(uuid, text)
  FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.promote_authenticated_collection_device(uuid, text)
  FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.redeem_reward(uuid)
  FROM PUBLIC;
