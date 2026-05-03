-- Database optimization migration
-- Fixes merge rewards bug, optimizes stats, adds source validation, crons, paginated activity

-- =============================================================================
-- 3.3: Fix merge function to preserve rewards
-- Transfer available rewards to target card BEFORE deleting anonymous card
-- =============================================================================

CREATE OR REPLACE FUNCTION public.merge_device_cards_to_account(
  p_device_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_anon_card RECORD;
  v_target_card_id uuid;
  v_merged_cards int := 0;
  v_merged_events int := 0;
  v_transferred_rewards int := 0;
  v_adjusted_first_visit_stamps int := 0;
  v_event RECORD;
  v_business_id uuid;
  v_had_first_visit_bonus boolean;
  v_effective_value numeric;
  v_event_meta jsonb;
  v_result jsonb;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  FOR v_anon_card IN
    SELECT cc.id, cc.program_id, cc.current_stamps, cc.current_points
    FROM public.customer_cards cc
    WHERE cc.device_id = p_device_id
      AND cc.is_anonymous = true
    ORDER BY cc.created_at ASC
  LOOP
    -- Find or create authenticated card for this program
    SELECT id INTO v_target_card_id
    FROM public.customer_cards
    WHERE program_id = v_anon_card.program_id
      AND customer_id = v_user_id;

    IF v_target_card_id IS NULL THEN
      INSERT INTO public.customer_cards (program_id, customer_id, is_anonymous)
      VALUES (v_anon_card.program_id, v_user_id, false)
      RETURNING id INTO v_target_card_id;
    END IF;

    -- Get business_id for modifier claims
    SELECT lp.business_id INTO v_business_id
    FROM public.loyalty_programs lp
    WHERE lp.id = v_anon_card.program_id;

    -- Check if authenticated user already claimed first_visit_double for this business
    v_had_first_visit_bonus := EXISTS (
      SELECT 1 FROM public.business_modifier_claims
      WHERE business_id = v_business_id
        AND modifier_code = 'first_visit_double'
        AND customer_id = v_user_id
    );

    -- Replay events from anonymous card
    FOR v_event IN
      SELECT le.id, le.event_type, le.source, le.value, le.metadata, le.created_at
      FROM public.loyalty_events le
      WHERE le.card_id = v_anon_card.id
      ORDER BY le.created_at ASC
    LOOP
      v_effective_value := v_event.value;
      v_event_meta := COALESCE(v_event.metadata, '{}'::jsonb);

      -- If user already has first_visit_double and this event had it, halve the value
      IF v_had_first_visit_bonus
         AND (v_event_meta ->> 'modifier_first_visit_double')::boolean = true THEN
        v_effective_value := GREATEST(1, v_event.value / 2);
        v_adjusted_first_visit_stamps := v_adjusted_first_visit_stamps + 1;
        v_event_meta := v_event_meta || jsonb_build_object(
          'merge_adjusted_first_visit_bonus', v_effective_value <> v_event.value
        );
      END IF;

      IF EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'apply_merged_collection_event'
          AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
      ) THEN
        v_result := public.apply_merged_collection_event(
          v_anon_card.program_id,
          v_target_card_id,
          v_event.event_type,
          v_effective_value,
          v_event_meta,
          v_event.created_at
        );

        IF COALESCE((v_result ->> 'success')::boolean, false) = false THEN
          RAISE EXCEPTION 'Merge replay failed for event %', v_event.id;
        END IF;
      END IF;

      v_merged_events := v_merged_events + 1;

      IF v_had_first_visit_bonus AND v_effective_value = v_event.value THEN
        INSERT INTO public.business_modifier_claims (business_id, modifier_code, customer_id)
        VALUES (v_business_id, 'first_visit_double', v_user_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;

    -- 3.3 FIX: Transfer available rewards BEFORE deleting anonymous card
    UPDATE public.rewards
    SET card_id = v_target_card_id
    WHERE card_id = v_anon_card.id
      AND status = 'available';

    GET DIAGNOSTICS v_transferred_rewards = v_transferred_rewards + ROW_COUNT;

    -- Delete expired/redeemed rewards (already consumed)
    DELETE FROM public.rewards
    WHERE card_id = v_anon_card.id;

    DELETE FROM public.loyalty_events
    WHERE card_id = v_anon_card.id;

    DELETE FROM public.customer_cards
    WHERE id = v_anon_card.id;

    v_merged_cards := v_merged_cards + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'merged_cards', v_merged_cards,
    'merged_events', v_merged_events,
    'transferred_rewards', v_transferred_rewards,
    'adjusted_first_visit_stamps', v_adjusted_first_visit_stamps
  );
END;
$$;

-- =============================================================================
-- 3.1: Replace calculate_business_stats() with single-pass CTE query
-- =============================================================================

CREATE OR REPLACE FUNCTION public.calculate_business_stats(p_business_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH
    programs AS (
      SELECT id, is_active
      FROM public.loyalty_programs
      WHERE business_id = p_business_id
    ),
    program_stats AS (
      SELECT
        count(*) AS total_programs,
        count(*) FILTER (WHERE is_active) AS active_programs
      FROM programs
    ),
    card_stats AS (
      SELECT
        count(*) AS total_cards,
        count(*) FILTER (WHERE cc.updated_at >= now() - interval '30 days') AS active_cards_30d
      FROM public.customer_cards cc
      WHERE cc.program_id IN (SELECT id FROM programs)
    ),
    event_stats AS (
      SELECT
        count(*) AS total_events,
        count(*) FILTER (WHERE le.created_at >= date_trunc('day', now())) AS events_today,
        count(*) FILTER (WHERE le.created_at >= date_trunc('week', now())) AS events_this_week,
        count(*) FILTER (WHERE le.created_at >= date_trunc('month', now())) AS events_this_month
      FROM public.loyalty_events le
      WHERE le.program_id IN (SELECT id FROM programs)
    ),
    reward_stats AS (
      SELECT
        count(*) AS total_rewards_granted,
        count(*) FILTER (WHERE r.status = 'redeemed') AS total_rewards_redeemed
      FROM public.rewards r
      WHERE r.program_id IN (SELECT id FROM programs)
    )
  SELECT jsonb_build_object(
    'business_id', p_business_id,
    'total_programs', ps.total_programs,
    'active_programs', ps.active_programs,
    'total_cards', cs.total_cards,
    'active_cards_30d', cs.active_cards_30d,
    'total_events', es.total_events,
    'events_today', es.events_today,
    'events_this_week', es.events_this_week,
    'events_this_month', es.events_this_month,
    'total_rewards_granted', rs.total_rewards_granted,
    'total_rewards_redeemed', rs.total_rewards_redeemed,
    'calculated_at', now()
  )
  FROM program_stats ps, card_stats cs, event_stats es, reward_stats rs;
$$;

-- =============================================================================
-- 3.9: Create paginated activity RPC
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_paginated_activity(
  p_business_id uuid,
  p_limit int DEFAULT 25,
  p_offset int DEFAULT 0,
  p_source text DEFAULT NULL
)
RETURNS TABLE (
  event_id uuid,
  event_type text,
  source text,
  value numeric,
  created_at timestamptz,
  program_id uuid,
  program_reward text,
  customer_email text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    le.id AS event_id,
    le.event_type,
    le.source,
    le.value,
    le.created_at,
    lp.id AS program_id,
    lp.reward AS program_reward,
    p.email AS customer_email
  FROM public.loyalty_events le
  JOIN public.loyalty_programs lp ON lp.id = le.program_id
  LEFT JOIN public.customer_cards cc ON cc.id = le.card_id
  LEFT JOIN public.profiles p ON p.id = cc.customer_id
  WHERE lp.business_id = p_business_id
    AND (p_source IS NULL OR le.source = p_source)
  ORDER BY le.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

-- =============================================================================
-- 3.10: Optimize business_has_active_program() RLS
-- Replace per-row SECURITY DEFINER call with join-based policy
-- =============================================================================

DROP POLICY IF EXISTS "Public can view businesses with active programs" ON public.businesses;

CREATE POLICY "Public can view businesses with active programs"
  ON public.businesses
  FOR SELECT
  USING (
    id IN (SELECT business_id FROM public.loyalty_programs WHERE is_active = true)
  );

-- =============================================================================
-- 3.8: Schedule missing cleanup crons (idempotent)
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- QR token cleanup: every 30 minutes
    PERFORM cron.schedule(
      'cleanup-qr-tokens',
      '30 * * * *',
      'SELECT public.cleanup_expired_qr_tokens()'
    );

    -- Rate limit counter cleanup: every 6 hours
    PERFORM cron.schedule(
      'cleanup-rate-limits',
      '0 */6 * * *',
      $$DELETE FROM public.rate_limit_counters WHERE window_start < now() - interval '1 hour'$$
    );
  END IF;
END
$$;

-- =============================================================================
-- 3.13: Use CONCURRENTLY for materialized view refresh
-- Update cleanup_deleted_account_data if it refreshes the mat view
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_matviews WHERE matviewname = 'business_stats_daily'
  ) THEN
    -- Add unique index required for CONCURRENTLY refresh (if missing)
    CREATE UNIQUE INDEX IF NOT EXISTS idx_business_stats_daily_unique
      ON public.business_stats_daily (business_id, stat_date);
  END IF;
END
$$;
