-- =============================================================================
-- 024: Account deletion support
-- Fixes FK delete semantics and adds post-auth cleanup helper for partitioned
-- loyalty events, Vault secrets, and derived stats.
-- =============================================================================

DO $$
DECLARE
  v_constraint_name text;
BEGIN
  SELECT tc.constraint_name
  INTO v_constraint_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.constraint_schema = kcu.constraint_schema
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND tc.table_name = 'businesses'
    AND kcu.column_name = 'owner_id'
  LIMIT 1;

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.businesses DROP CONSTRAINT %I', v_constraint_name);
  END IF;
END;
$$;

ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_owner_id_fkey
  FOREIGN KEY (owner_id)
  REFERENCES public.profiles(id)
  ON DELETE CASCADE;

DO $$
DECLARE
  v_constraint_name text;
BEGIN
  SELECT tc.constraint_name
  INTO v_constraint_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.constraint_schema = kcu.constraint_schema
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND tc.table_name = 'customer_cards'
    AND kcu.column_name = 'customer_id'
  LIMIT 1;

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.customer_cards DROP CONSTRAINT %I', v_constraint_name);
  END IF;
END;
$$;

ALTER TABLE public.customer_cards
  ADD CONSTRAINT customer_cards_customer_id_fkey
  FOREIGN KEY (customer_id)
  REFERENCES public.profiles(id)
  ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.cleanup_deleted_account_data(
  p_card_ids uuid[] DEFAULT '{}',
  p_program_ids uuid[] DEFAULT '{}',
  p_vault_secret_ids uuid[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted_events integer := 0;
  v_deleted_secrets integer := 0;
BEGIN
  IF coalesce(array_length(p_card_ids, 1), 0) > 0
    OR coalesce(array_length(p_program_ids, 1), 0) > 0 THEN
    DELETE FROM public.loyalty_events
    WHERE (
      coalesce(array_length(p_card_ids, 1), 0) > 0
      AND card_id = ANY (p_card_ids)
    )
    OR (
      coalesce(array_length(p_program_ids, 1), 0) > 0
      AND program_id = ANY (p_program_ids)
    );

    GET DIAGNOSTICS v_deleted_events = ROW_COUNT;
  END IF;

  IF coalesce(array_length(p_vault_secret_ids, 1), 0) > 0 THEN
    DELETE FROM vault.secrets
    WHERE id = ANY (p_vault_secret_ids);

    GET DIAGNOSTICS v_deleted_secrets = ROW_COUNT;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_matviews
    WHERE schemaname = 'public'
      AND matviewname = 'business_stats_daily'
  ) THEN
    REFRESH MATERIALIZED VIEW public.business_stats_daily;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'deleted_events', v_deleted_events,
    'deleted_vault_secrets', v_deleted_secrets
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_deleted_account_data(uuid[], uuid[], uuid[]) FROM anon, authenticated;
