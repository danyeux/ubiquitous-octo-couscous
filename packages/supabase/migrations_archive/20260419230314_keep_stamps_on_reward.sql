-- =============================================================================
-- Stop resetting stamps when a reward is granted
-- Previously: process_collection_event subtracted stamp_target on reward grant
-- Now: stamps stay at their full value until explicit redemption via redeem_reward()
-- =============================================================================

-- 6-param version (current primary signature with p_customer_id, p_device_id)
CREATE OR REPLACE FUNCTION public.process_collection_event(
  p_program_id uuid,
  p_card_id uuid,
  p_event_type text,
  p_source text,
  p_value numeric DEFAULT 1,
  p_metadata jsonb DEFAULT '{}',
  p_customer_id uuid DEFAULT NULL,
  p_device_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program public.loyalty_programs%ROWTYPE;
  v_card public.customer_cards%ROWTYPE;
  v_event_id uuid;
  v_reward_granted boolean := false;
  v_reward_code text;
  v_new_stamps int;
  v_new_points numeric;
  v_effective_value numeric;
  v_bonus_amounts int[] := '{}';
  v_bonus_names text[] := '{}';
  v_total_bonus int := 0;
  v_stack_bonuses boolean := false;
  v_period text;
  v_required int;
  v_streak_stamps int;
  v_streak_count bigint;
  v_chance numeric;
  v_best_idx int;
  v_applied_names text[] := '{}';
  v_enriched_meta jsonb;
  v_customer_has_business_history boolean := false;
  v_device_has_business_history boolean := false;
BEGIN
  SELECT * INTO v_card FROM public.customer_cards WHERE id = p_card_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card not found');
  END IF;

  SELECT * INTO v_program FROM public.loyalty_programs WHERE id = p_program_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program not found');
  END IF;

  IF v_card.program_id != p_program_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card does not belong to program');
  END IF;

  IF NOT v_program.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program is not active');
  END IF;

  v_effective_value := p_value;

  IF v_program.program_type = 'stamps' AND v_program.modifiers != '{}'::jsonb THEN
    v_stack_bonuses := COALESCE((v_program.modifiers ->> 'stack_bonuses')::boolean, false);

    IF COALESCE((v_program.modifiers -> 'first_visit_double' ->> 'enabled')::boolean, false) THEN
      IF p_customer_id IS NOT NULL THEN
        SELECT (
          EXISTS (
            SELECT 1
            FROM public.business_modifier_claims
            WHERE business_id = v_program.business_id
              AND modifier_code = 'first_visit_double'
              AND customer_id = p_customer_id
          )
          OR EXISTS (
            SELECT 1
            FROM public.loyalty_events le
            JOIN public.customer_cards cc ON cc.id = le.card_id
            JOIN public.loyalty_programs lp ON lp.id = le.program_id
            WHERE cc.customer_id = p_customer_id
              AND lp.business_id = v_program.business_id
              AND le.event_type = 'stamp'
          )
        )
        INTO v_customer_has_business_history;

        IF p_device_id IS NOT NULL THEN
          SELECT (
            EXISTS (
              SELECT 1
              FROM public.business_modifier_claims
              WHERE business_id = v_program.business_id
                AND modifier_code = 'first_visit_double'
                AND device_id = p_device_id
            )
            OR EXISTS (
              SELECT 1
              FROM public.loyalty_events le
              JOIN public.customer_cards cc ON cc.id = le.card_id
              JOIN public.loyalty_programs lp ON lp.id = le.program_id
              WHERE cc.device_id = p_device_id
                AND cc.is_anonymous = true
                AND lp.business_id = v_program.business_id
                AND le.event_type = 'stamp'
            )
          )
          INTO v_device_has_business_history;
        END IF;

        IF NOT (v_customer_has_business_history OR v_device_has_business_history) THEN
          v_bonus_amounts := array_append(v_bonus_amounts, 1);
          v_bonus_names := array_append(v_bonus_names, 'first_visit_double');
        END IF;
      ELSIF p_device_id IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1
          FROM public.business_modifier_claims
          WHERE business_id = v_program.business_id
            AND modifier_code = 'first_visit_double'
            AND device_id = p_device_id
        ) THEN
          v_bonus_amounts := array_append(v_bonus_amounts, 1);
          v_bonus_names := array_append(v_bonus_names, 'first_visit_double');
        END IF;
      END IF;
    END IF;

    IF COALESCE((v_program.modifiers -> 'streak_bonus' ->> 'enabled')::boolean, false) THEN
      v_period := v_program.modifiers -> 'streak_bonus' ->> 'period';
      v_required := (v_program.modifiers -> 'streak_bonus' ->> 'required_streak')::int;
      v_streak_stamps := COALESCE((v_program.modifiers -> 'streak_bonus' ->> 'bonus_stamps')::int, 1);
      IF v_period IS NOT NULL AND v_required IS NOT NULL AND v_required >= 2 THEN
        SELECT count(DISTINCT date_trunc(v_period, le.created_at))
        INTO v_streak_count
        FROM public.loyalty_events le
        WHERE le.card_id = p_card_id
          AND le.event_type = 'stamp'
          AND le.created_at >= date_trunc(v_period, now()) - (v_required - 1) * ('1 ' || v_period)::interval
          AND le.created_at < date_trunc(v_period, now());
        IF v_streak_count >= v_required - 1 THEN
          v_bonus_amounts := array_append(v_bonus_amounts, v_streak_stamps);
          v_bonus_names := array_append(v_bonus_names, 'streak_bonus');
        END IF;
      END IF;
    END IF;

    IF COALESCE((v_program.modifiers -> 'lucky_double' ->> 'enabled')::boolean, false) THEN
      v_chance := COALESCE((v_program.modifiers -> 'lucky_double' ->> 'chance_percent')::numeric, 0);
      IF v_chance > 0 AND random() * 100 < v_chance THEN
        v_bonus_amounts := array_append(v_bonus_amounts, 1);
        v_bonus_names := array_append(v_bonus_names, 'lucky_double');
      END IF;
    END IF;

    IF array_length(v_bonus_amounts, 1) IS NOT NULL AND array_length(v_bonus_amounts, 1) > 0 THEN
      IF v_stack_bonuses THEN
        FOR i IN 1..array_length(v_bonus_amounts, 1) LOOP
          v_total_bonus := v_total_bonus + v_bonus_amounts[i];
        END LOOP;
        v_applied_names := v_bonus_names;
      ELSE
        v_best_idx := 1;
        FOR i IN 1..array_length(v_bonus_amounts, 1) LOOP
          IF v_bonus_amounts[i] > v_bonus_amounts[v_best_idx] THEN
            v_best_idx := i;
          END IF;
        END LOOP;
        v_total_bonus := v_bonus_amounts[v_best_idx];
        v_applied_names := ARRAY[v_bonus_names[v_best_idx]];
      END IF;
      v_effective_value := p_value + v_total_bonus;
    END IF;
  END IF;

  IF v_total_bonus > 0 THEN
    v_enriched_meta := p_metadata || jsonb_build_object(
      'base_value', p_value,
      'effective_value', v_effective_value,
      'applied_modifiers', to_jsonb(v_applied_names),
      'stack_bonuses', v_stack_bonuses
    );
  ELSE
    v_enriched_meta := p_metadata;
  END IF;

  INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
  VALUES (p_card_id, p_program_id, p_event_type, p_source, v_effective_value, v_enriched_meta)
  RETURNING id INTO v_event_id;

  IF v_program.program_type = 'stamps' THEN
    v_new_stamps := v_card.current_stamps + v_effective_value;

    IF v_program.stamp_target IS NOT NULL AND v_new_stamps >= v_program.stamp_target THEN
      v_reward_granted := true;
      v_reward_code := 'RWD-' || substring(gen_random_uuid()::text, 1, 8);
      -- Stamps stay at their accumulated value; redemption via redeem_reward() subtracts stamp_target
      INSERT INTO public.rewards (card_id, program_id, reward_type, reward_code, status, expires_at, reward)
      VALUES (p_card_id, p_program_id, 'stamp_completion', v_reward_code, 'available', now() + interval '30 days', v_program.reward);
    END IF;

    UPDATE public.customer_cards
    SET current_stamps = v_new_stamps, updated_at = now()
    WHERE id = p_card_id;
  ELSE
    v_new_points := v_card.current_points + p_value;

    UPDATE public.customer_cards
    SET current_points = v_new_points, updated_at = now()
    WHERE id = p_card_id;
  END IF;

  IF 'first_visit_double' = ANY(v_applied_names) THEN
    IF p_customer_id IS NOT NULL THEN
      INSERT INTO public.business_modifier_claims (business_id, modifier_code, customer_id)
      VALUES (v_program.business_id, 'first_visit_double', p_customer_id)
      ON CONFLICT DO NOTHING;
    ELSIF p_device_id IS NOT NULL THEN
      INSERT INTO public.business_modifier_claims (business_id, modifier_code, device_id)
      VALUES (v_program.business_id, 'first_visit_double', p_device_id)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL AND p_device_id IS NOT NULL THEN
    INSERT INTO public.business_modifier_claims (business_id, modifier_code, device_id)
    VALUES (v_program.business_id, 'first_visit_double', p_device_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_program.program_type = 'stamps' THEN
    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'stamps_collected', v_new_stamps,
      'reward_granted', v_reward_granted,
      'reward_code', v_reward_code,
      'effective_value', v_effective_value,
      'applied_modifiers', to_jsonb(v_applied_names)
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'card_id', p_card_id,
    'points_balance', v_new_points,
    'reward_granted', false,
    'effective_value', p_value,
    'applied_modifiers', '[]'::jsonb
  );
END;
$$;