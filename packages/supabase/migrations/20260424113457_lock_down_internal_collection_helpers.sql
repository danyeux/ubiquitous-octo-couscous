-- Lock down internal collection helpers that were exposed to API callers by
-- the baseline's blanket grant (00000000000000_baseline.sql:2100):
--   GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;
--
-- Three functions need a tighter surface:
--
--   1. merge_trusted_device_cards(uuid, text)
--      Called transitively from reconcile_device_on_auth(). Trusts
--      p_customer_id without verifying auth.uid(); direct invocation by anon
--      or authenticated lets a caller merge any anon device's cards into any
--      user's account. Revoked from anon + authenticated — service_role
--      retains EXECUTE for migrations, and the reconcile path still works
--      because reconcile_device_on_auth is SECURITY DEFINER (owned by
--      postgres, which keeps EXECUTE).
--
--   2. promote_authenticated_collection_device(uuid, text)
--      Called exclusively from the edge function _shared/process-event.ts via
--      the service-role admin client. Trusts p_user_id; direct invocation by
--      authenticated callers lets a user claim arbitrary device IDs as
--      "trusted" for arbitrary users. Revoked from anon + authenticated.
--
--   3. redeem_reward(uuid)
--      Legitimate caller is an authenticated user via
--      apps/mobile/hooks/useRewards.ts. The function already guards with
--      `auth.uid() IS NULL → {success:false, error:'auth_required'}`, but
--      revoking EXECUTE from anon upgrades that to a Postgres-level rejection
--      (defense-in-depth) and aligns behavior with the other helpers.
--      Authenticated retains EXECUTE so the mobile redeem flow still works.
--
-- All three functions keep their existing bodies, ownership (postgres), and
-- SECURITY DEFINER flag. Only EXECUTE grants change.

REVOKE EXECUTE ON FUNCTION public.merge_trusted_device_cards(uuid, text)
  FROM anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.promote_authenticated_collection_device(uuid, text)
  FROM anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.redeem_reward(uuid)
  FROM anon;
