-- Overview dashboard metrics RPC
-- Returns all four metrics (stamps, first_visits, return_visits, redeemed)
-- for all time ranges in a single call using conditional aggregation.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.calculate_overview_metrics(p_business_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program_ids uuid[];
  v_now timestamptz := now();
  v_today timestamptz := date_trunc('day', v_now);
  v_yesterday timestamptz := v_today - interval '1 day';
  v_week timestamptz := date_trunc('week', v_now);
  v_prev_week timestamptz := v_week - interval '1 week';
  v_month timestamptz := date_trunc('month', v_now);
  v_prev_month timestamptz := v_month - interval '1 month';
  v_stamps jsonb;
  v_first_visits jsonb;
  v_return_visits jsonb;
  v_redeemed jsonb;
BEGIN
  -- Collect all program IDs for this business once
  SELECT array_agg(id) INTO v_program_ids
  FROM public.loyalty_programs
  WHERE business_id = p_business_id;

  IF v_program_ids IS NULL THEN
    RETURN jsonb_build_object('has_programs', false);
  END IF;

  -- Stamps collected: single scan with FILTER
  SELECT jsonb_build_object(
    'today',      coalesce(sum(value) FILTER (WHERE created_at >= v_today), 0),
    'yesterday',  coalesce(sum(value) FILTER (WHERE created_at >= v_yesterday AND created_at < v_today), 0),
    'this_week',  coalesce(sum(value) FILTER (WHERE created_at >= v_week), 0),
    'prev_week',  coalesce(sum(value) FILTER (WHERE created_at >= v_prev_week AND created_at < v_week), 0),
    'this_month', coalesce(sum(value) FILTER (WHERE created_at >= v_month), 0),
    'prev_month', coalesce(sum(value) FILTER (WHERE created_at >= v_prev_month AND created_at < v_month), 0),
    'all_time',   coalesce(sum(value), 0)
  ) INTO v_stamps
  FROM public.loyalty_events
  WHERE program_id = ANY(v_program_ids) AND event_type = 'stamp';

  -- First visits: card creation = first tap (single scan of customer_cards)
  SELECT jsonb_build_object(
    'today',      count(*) FILTER (WHERE created_at >= v_today),
    'yesterday',  count(*) FILTER (WHERE created_at >= v_yesterday AND created_at < v_today),
    'this_week',  count(*) FILTER (WHERE created_at >= v_week),
    'prev_week',  count(*) FILTER (WHERE created_at >= v_prev_week AND created_at < v_week),
    'this_month', count(*) FILTER (WHERE created_at >= v_month),
    'prev_month', count(*) FILTER (WHERE created_at >= v_prev_month AND created_at < v_month),
    'all_time',   count(*)
  ) INTO v_first_visits
  FROM public.customer_cards
  WHERE program_id = ANY(v_program_ids);

  -- Return visits: unique cards that tapped in period but were created before period start
  SELECT jsonb_build_object(
    'today',      count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_today AND cc.created_at < v_today),
    'yesterday',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_yesterday AND le.created_at < v_today AND cc.created_at < v_yesterday),
    'this_week',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_week AND cc.created_at < v_week),
    'prev_week',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_prev_week AND le.created_at < v_week AND cc.created_at < v_prev_week),
    'this_month', count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_month AND cc.created_at < v_month),
    'prev_month', count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_prev_month AND le.created_at < v_month AND cc.created_at < v_prev_month),
    'all_time',   count(DISTINCT le.card_id) FILTER (WHERE cc.created_at < le.created_at)
  ) INTO v_return_visits
  FROM public.loyalty_events le
  JOIN public.customer_cards cc ON cc.id = le.card_id
  WHERE le.program_id = ANY(v_program_ids);

  -- Redeemed rewards: single scan
  SELECT jsonb_build_object(
    'today',      count(*) FILTER (WHERE redeemed_at >= v_today),
    'yesterday',  count(*) FILTER (WHERE redeemed_at >= v_yesterday AND redeemed_at < v_today),
    'this_week',  count(*) FILTER (WHERE redeemed_at >= v_week),
    'prev_week',  count(*) FILTER (WHERE redeemed_at >= v_prev_week AND redeemed_at < v_week),
    'this_month', count(*) FILTER (WHERE redeemed_at >= v_month),
    'prev_month', count(*) FILTER (WHERE redeemed_at >= v_prev_month AND redeemed_at < v_month),
    'all_time',   count(*)
  ) INTO v_redeemed
  FROM public.rewards
  WHERE program_id = ANY(v_program_ids) AND status = 'redeemed';

  RETURN jsonb_build_object(
    'has_programs', true,
    'stamps', v_stamps,
    'first_visits', v_first_visits,
    'return_visits', v_return_visits,
    'redeemed', v_redeemed
  );
END;
$$;
