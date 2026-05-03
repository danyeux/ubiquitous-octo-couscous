-- =============================================================================
-- 023: Vault secret helper for webhook signing
-- Allows service-role edge functions to resolve webhook secrets by vault ID.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_vault_secret(p_secret_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_decrypted text;
BEGIN
  SELECT decrypted_secret INTO v_decrypted
  FROM vault.decrypted_secrets
  WHERE id = p_secret_id;

  IF v_decrypted IS NULL THEN
    RAISE EXCEPTION 'Vault secret % not found or not decryptable', p_secret_id;
  END IF;

  RETURN v_decrypted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_vault_secret(uuid) FROM anon, authenticated;
