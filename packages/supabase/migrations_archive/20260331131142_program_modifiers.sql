-- ---------------------------------------------------------------------------
-- Program Modifiers: stamp bonus system
-- Adds a JSONB modifiers column to loyalty_programs and updates
-- process_collection_event() to evaluate modifiers atomically.
-- ---------------------------------------------------------------------------

-- 1. Add modifiers column (default empty = no modifiers active)
ALTER TABLE public.loyalty_programs
ADD COLUMN IF NOT EXISTS modifiers jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Structural check: must be a JSON object
ALTER TABLE public.loyalty_programs
ADD CONSTRAINT chk_modifiers_valid CHECK (jsonb_typeof(modifiers) = 'object');

-- 3. Replace process_collection_event() with modifier-aware version
CREATE OR REPLACE FUNCTION public.process_collection_event(
  p_program_id   uuid,
  p_card_id      uuid,
  p_event_type   text,
  p_source       text,
  p_value        numeric DEFAULT 1,
  p_metadata     jsonb DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program        public.loyalty_programs%ROWTYPE;
  v_card           public.customer_cards%ROWTYPE;
  v_event_id       uuid;
  v_reward_granted boolean := false;
  v_reward_code    text;
  v_new_stamps     int;
  v_new_points     numeric;
  -- Modifier variables
  v_effective_value numeric;
  v_bonus_amounts   int[] := '{}';
  v_bonus_names     text[] := '{}';
  v_total_bonus     int := 0;
  v_stack_bonuses   boolean := false;
  v_prior_events    bigint;
  v_period          text;
  v_required        int;
  v_streak_stamps   int;
  v_streak_count    bigint;
  v_chance          numeric;
  v_best_idx        int;
  v_applied_names   text[] := '{}';
  v_enriched_meta   jsonb;
BEGIN
  -- Lock the card row to prevent concurrent updates
  SELECT * INTO v_card FROM public.customer_cards WHERE id = p_card_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card not found');
  END IF;

  SELECT * INTO v_program FROM public.loyalty_programs WHERE id = p_program_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program not found');
  END IF;

  -- Verify card belongs to this program
  IF v_card.program_id != p_program_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card does not belong to program');
  END IF;

  IF NOT v_program.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program is not active');
  END IF;

  v_effective_value := p_value;

  -- =========================================================================
  -- MODIFIER EVALUATION (stamps programs only)
  -- =========================================================================
  IF v_program.program_type = 'stamps' AND v_program.modifiers != '{}'::jsonb THEN

    v_stack_bonuses := COALESCE((v_program.modifiers->>'stack_bonuses')::boolean, false);

    -- ----- First Visit Double -----
    IF COALESCE((v_program.modifiers->'first_visit_double'->>'enabled')::boolean, false) THEN
      SELECT count(*) INTO v_prior_events
      FROM public.loyalty_events
      WHERE card_id = p_card_id
        AND event_type = 'stamp';

      IF v_prior_events = 0 THEN
        v_bonus_amounts := array_append(v_bonus_amounts, 1);
        v_bonus_names := array_append(v_bonus_names, 'first_visit_double');
      END IF;
    END IF;

    -- ----- Streak Bonus -----
    IF COALESCE((v_program.modifiers->'streak_bonus'->>'enabled')::boolean, false) THEN
      v_period := v_program.modifiers->'streak_bonus'->>'period';
      v_required := (v_program.modifiers->'streak_bonus'->>'required_streak')::int;
      v_streak_stamps := COALESCE((v_program.modifiers->'streak_bonus'->>'bonus_stamps')::int, 1);

      IF v_period IS NOT NULL AND v_required IS NOT NULL AND v_required >= 2 THEN
        -- Count distinct prior periods with stamp events in the lookback window.
        -- Current period excluded (this event not yet inserted).
        -- We need (required - 1) prior consecutive periods to fire the bonus now.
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

    -- ----- Lucky Double -----
    IF COALESCE((v_program.modifiers->'lucky_double'->>'enabled')::boolean, false) THEN
      v_chance := COALESCE((v_program.modifiers->'lucky_double'->>'chance_percent')::numeric, 0);
      IF v_chance > 0 AND random() * 100 < v_chance THEN
        v_bonus_amounts := array_append(v_bonus_amounts, 1);
        v_bonus_names := array_append(v_bonus_names, 'lucky_double');
      END IF;
    END IF;

    -- ----- Apply stacking rule -----
    IF array_length(v_bonus_amounts, 1) IS NOT NULL AND array_length(v_bonus_amounts, 1) > 0 THEN
      IF v_stack_bonuses THEN
        -- All bonuses add up
        FOR i IN 1..array_length(v_bonus_amounts, 1) LOOP
          v_total_bonus := v_total_bonus + v_bonus_amounts[i];
        END LOOP;
        v_applied_names := v_bonus_names;
      ELSE
        -- Only the best single bonus fires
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

  -- =========================================================================
  -- Enrich metadata with modifier audit trail
  -- =========================================================================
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

  -- Insert the loyalty event (with effective_value, not base)
  INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
  VALUES (p_card_id, p_program_id, p_event_type, p_source, v_effective_value, v_enriched_meta)
  RETURNING id INTO v_event_id;

  -- Update card based on program type
  IF v_program.program_type = 'stamps' THEN
    v_new_stamps := v_card.current_stamps + v_effective_value;

    -- Check if stamp target reached
    IF v_program.stamp_target IS NOT NULL AND v_new_stamps >= v_program.stamp_target THEN
      v_reward_granted := true;
      v_reward_code := 'RWD-' || substring(gen_random_uuid()::text, 1, 8);
      v_new_stamps := v_new_stamps - v_program.stamp_target;

      INSERT INTO public.rewards (card_id, program_id, reward_type, reward_code, status, expires_at)
      VALUES (p_card_id, p_program_id, 'stamp_completion', v_reward_code, 'available', now() + interval '30 days');
    END IF;

    UPDATE public.customer_cards
    SET current_stamps = v_new_stamps, updated_at = now()
    WHERE id = p_card_id;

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

  ELSIF v_program.program_type = 'points' THEN
    v_new_points := v_card.current_points + p_value;

    UPDATE public.customer_cards
    SET current_points = v_new_points, updated_at = now()
    WHERE id = p_card_id;

    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'points_balance', v_new_points,
      'reward_granted', false,
      'effective_value', p_value,
      'applied_modifiers', '[]'::jsonb
    );
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Unknown program type');
  END IF;
END;
$$;
