-- =============================================================================
-- Unify reward accounting, trusted-device merge, and redemption ownership
-- =============================================================================

-- Restore trusted device tracking as the canonical merge-on-auth model.
CREATE TABLE IF NOT EXISTS public.account_devices (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  last_authenticated_collection_at timestamptz,
  last_merge_at timestamptz,
  PRIMARY KEY (user_id, device_id)
);

ALTER TABLE public.account_devices ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS idx_account_devices_one_current
  ON public.account_devices (user_id)
  WHERE is_current = true;

CREATE INDEX IF NOT EXISTS idx_account_devices_user_last_seen
  ON public.account_devices (user_id, last_seen_at DESC);

DROP FUNCTION IF EXISTS public.apply_merged_collection_event(uuid, uuid, text, numeric, jsonb, timestamptz);
DROP FUNCTION IF EXISTS public.merge_anonymous_cards(uuid, text);

-- Keep helper output tiny; callers only need counts for UX.
CREATE OR REPLACE FUNCTION public.summarize_anonymous_device_cards(p_device_id text)
RETURNS TABLE (
  card_count integer,
  stamp_count integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    count(*)::integer AS card_count,
    coalesce(sum(current_stamps), 0)::integer AS stamp_count
  FROM public.customer_cards
  WHERE device_id = p_device_id
    AND is_anonymous = true;
$$;

-- Canonical merge helper: never replay historical events.
-- Instead, either claim the anonymous card directly or transfer state into
-- the authenticated card for the same program. At merge time we also
-- reconcile identity-scoped modifier claims (currently: first_visit_double)
-- so a bonus can never be granted twice at the same business across an
-- anon collection and an authenticated collection by the same person.
CREATE OR REPLACE FUNCTION public.merge_trusted_device_cards(
  p_customer_id uuid,
  p_device_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_anon_card public.customer_cards%ROWTYPE;
  v_target_card public.customer_cards%ROWTYPE;
  v_program public.loyalty_programs%ROWTYPE;
  v_merged_cards integer := 0;
  v_claimed_cards integer := 0;
  v_merged_events integer := 0;
  v_transferred_rewards integer := 0;
  v_compensated_bonuses integer := 0;
  v_rows integer := 0;
  v_bonus_event_id uuid;
  v_customer_has_claim boolean;
  v_stamps_to_transfer integer;
  v_pre_thresholds integer;
  v_post_thresholds integer;
BEGIN
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'customer_id is required';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  FOR v_anon_card IN
    SELECT *
    FROM public.customer_cards
    WHERE device_id = p_device_id
      AND is_anonymous = true
    ORDER BY created_at, id
    FOR UPDATE
  LOOP
    SELECT * INTO v_program
    FROM public.loyalty_programs
    WHERE id = v_anon_card.program_id;

    v_stamps_to_transfer := v_anon_card.current_stamps;
    v_bonus_event_id := NULL;

    -- Compensation pass for first_visit_double. The collection path can only
    -- dedup the bonus when both identities are known at collection time; at
    -- merge time both are known, so this is the single source of truth.
    IF v_program.id IS NOT NULL AND v_program.program_type = 'stamps' THEN
      SELECT id INTO v_bonus_event_id
      FROM public.loyalty_events
      WHERE card_id = v_anon_card.id
        AND metadata -> 'applied_modifiers' @> '["first_visit_double"]'::jsonb
      ORDER BY created_at ASC, id ASC
      LIMIT 1;

      IF v_bonus_event_id IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.business_modifier_claims
          WHERE business_id = v_program.business_id
            AND modifier_code = 'first_visit_double'
            AND customer_id = p_customer_id
        ) INTO v_customer_has_claim;

        IF v_customer_has_claim THEN
          -- Double bonus detected. Undo 1 stamp, annotate the event for the
          -- audit trail, and expire one anon-side reward if the subtraction
          -- crosses a threshold backwards. Keeps the invariant intact:
          --   current_stamps = collected - stamp_target * redeemed
          v_stamps_to_transfer := GREATEST(0, v_anon_card.current_stamps - 1);
          v_compensated_bonuses := v_compensated_bonuses + 1;

          UPDATE public.loyalty_events
          SET metadata = metadata || jsonb_build_object(
                'compensated_first_visit_double', true,
                'compensation_stamps', 1
              )
          WHERE id = v_bonus_event_id;

          IF v_program.stamp_target IS NOT NULL AND v_program.stamp_target > 0 THEN
            v_pre_thresholds := floor(v_anon_card.current_stamps::numeric / v_program.stamp_target)::int;
            v_post_thresholds := floor(v_stamps_to_transfer::numeric / v_program.stamp_target)::int;

            IF v_pre_thresholds > v_post_thresholds THEN
              UPDATE public.rewards
              SET status = 'expired', updated_at = now()
              WHERE id = (
                SELECT id FROM public.rewards
                WHERE card_id = v_anon_card.id
                  AND status = 'available'
                ORDER BY created_at DESC, id DESC
                LIMIT 1
              );
            END IF;
          END IF;
        ELSE
          -- Customer had no prior claim. Promote the anon claim into a
          -- customer claim so future anon collections at the same business
          -- (e.g., on a new device) are caught by the next merge.
          INSERT INTO public.business_modifier_claims (business_id, modifier_code, customer_id)
          VALUES (v_program.business_id, 'first_visit_double', p_customer_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END IF;
    END IF;

    SELECT *
    INTO v_target_card
    FROM public.customer_cards
    WHERE program_id = v_anon_card.program_id
      AND customer_id = p_customer_id
    FOR UPDATE;

    IF NOT FOUND THEN
      UPDATE public.customer_cards
      SET customer_id = p_customer_id,
          is_anonymous = false,
          device_id = NULL,
          anonymous_expires_at = NULL,
          current_stamps = v_stamps_to_transfer,
          updated_at = now()
      WHERE id = v_anon_card.id;

      v_claimed_cards := v_claimed_cards + 1;
    ELSE
      UPDATE public.loyalty_events
      SET card_id = v_target_card.id
      WHERE card_id = v_anon_card.id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      v_merged_events := v_merged_events + v_rows;

      UPDATE public.rewards
      SET card_id = v_target_card.id
      WHERE card_id = v_anon_card.id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      v_transferred_rewards := v_transferred_rewards + v_rows;

      UPDATE public.customer_cards
      SET current_stamps = v_target_card.current_stamps + v_stamps_to_transfer,
          current_points = v_target_card.current_points + v_anon_card.current_points,
          created_at = LEAST(v_target_card.created_at, v_anon_card.created_at),
          updated_at = now()
      WHERE id = v_target_card.id;

      DELETE FROM public.customer_cards
      WHERE id = v_anon_card.id;
    END IF;

    v_merged_cards := v_merged_cards + 1;
  END LOOP;

  -- Device is now trusted under this account. Any remaining device-scoped
  -- claims on this device served only as collection-time dedup; post-merge
  -- the customer-scoped claims are authoritative.
  DELETE FROM public.business_modifier_claims
  WHERE device_id = p_device_id;

  RETURN jsonb_build_object(
    'success', true,
    'merged_cards', v_merged_cards,
    'claimed_cards', v_claimed_cards,
    'merged_events', v_merged_events,
    'transferred_rewards', v_transferred_rewards,
    'compensated_bonuses', v_compensated_bonuses
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_device_on_auth(p_device_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_has_cards boolean;
  v_has_devices boolean;
  v_current_device text;
  v_card_count integer := 0;
  v_stamp_count integer := 0;
  v_merge_result jsonb := jsonb_build_object(
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0
  );
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.customer_cards WHERE customer_id = v_user_id
  ) INTO v_has_cards;

  SELECT EXISTS (
    SELECT 1 FROM public.account_devices WHERE user_id = v_user_id
  ) INTO v_has_devices;

  SELECT device_id
  INTO v_current_device
  FROM public.account_devices
  WHERE user_id = v_user_id
    AND is_current = true
  LIMIT 1;

  INSERT INTO public.account_devices (user_id, device_id, is_current, last_seen_at)
  VALUES (v_user_id, p_device_id, false, now())
  ON CONFLICT (user_id, device_id) DO UPDATE
  SET last_seen_at = now();

  SELECT card_count, stamp_count
  INTO v_card_count, v_stamp_count
  FROM public.summarize_anonymous_device_cards(p_device_id);

  IF NOT v_has_devices AND NOT v_has_cards THEN
    UPDATE public.account_devices
    SET is_current = (device_id = p_device_id),
        last_seen_at = now()
    WHERE user_id = v_user_id;

    IF v_card_count > 0 THEN
      v_merge_result := public.merge_trusted_device_cards(v_user_id, p_device_id);

      UPDATE public.account_devices
      SET last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
        'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
        'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
        'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
        'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
        'merged_stamps', v_stamp_count,
        'blocked_cards', 0,
        'blocked_stamps', 0
      );
    END IF;

    RETURN jsonb_build_object(
      'status', 'trusted_empty_account',
      'merged_cards', 0,
      'claimed_cards', 0,
      'merged_events', 0,
      'transferred_rewards', 0,
      'compensated_bonuses', 0,
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  IF v_current_device IS NOT NULL AND v_current_device = p_device_id THEN
    IF v_card_count > 0 THEN
      v_merge_result := public.merge_trusted_device_cards(v_user_id, p_device_id);

      UPDATE public.account_devices
      SET last_seen_at = now(),
          last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
        'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
        'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
        'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
        'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
        'merged_stamps', v_stamp_count,
        'blocked_cards', 0,
        'blocked_stamps', 0
      );
    END IF;

    UPDATE public.account_devices
    SET last_seen_at = now()
    WHERE user_id = v_user_id
      AND device_id = p_device_id;

    RETURN jsonb_build_object(
      'status', 'no_anonymous_cards',
      'merged_cards', 0,
      'claimed_cards', 0,
      'merged_events', 0,
      'transferred_rewards', 0,
      'compensated_bonuses', 0,
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'blocked_untrusted',
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0,
    'merged_stamps', 0,
    'blocked_cards', v_card_count,
    'blocked_stamps', v_stamp_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_authenticated_collection_device(
  p_user_id uuid,
  p_device_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_card_count integer := 0;
  v_stamp_count integer := 0;
  v_merge_result jsonb := jsonb_build_object(
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0
  );
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id is required';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  INSERT INTO public.account_devices (
    user_id,
    device_id,
    is_current,
    created_at,
    last_seen_at,
    last_authenticated_collection_at
  )
  VALUES (
    p_user_id,
    p_device_id,
    false,
    now(),
    now(),
    now()
  )
  ON CONFLICT (user_id, device_id) DO UPDATE
  SET last_seen_at = now(),
      last_authenticated_collection_at = now();

  UPDATE public.account_devices
  SET is_current = false
  WHERE user_id = p_user_id
    AND device_id <> p_device_id
    AND is_current = true;

  UPDATE public.account_devices
  SET is_current = true,
      last_seen_at = now(),
      last_authenticated_collection_at = now()
  WHERE user_id = p_user_id
    AND device_id = p_device_id;

  SELECT card_count, stamp_count
  INTO v_card_count, v_stamp_count
  FROM public.summarize_anonymous_device_cards(p_device_id);

  IF v_card_count > 0 THEN
    v_merge_result := public.merge_trusted_device_cards(p_user_id, p_device_id);

    UPDATE public.account_devices
    SET last_merge_at = now()
    WHERE user_id = p_user_id
      AND device_id = p_device_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'promoted',
    'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
    'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
    'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
    'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
    'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
    'merged_stamps', v_stamp_count
  );
END;
$$;

-- Reward issuance stays on collection only; current_stamps is now the unspent
-- balance and rewards are issued only when a new threshold is crossed.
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
  v_old_thresholds int := 0;
  v_new_thresholds int := 0;
  v_rewards_to_issue int := 0;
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

    IF v_program.stamp_target IS NOT NULL AND v_program.stamp_target > 0 THEN
      v_old_thresholds := floor(v_card.current_stamps::numeric / v_program.stamp_target)::int;
      v_new_thresholds := floor(v_new_stamps::numeric / v_program.stamp_target)::int;
      v_rewards_to_issue := GREATEST(v_new_thresholds - v_old_thresholds, 0);
    END IF;

    IF v_rewards_to_issue > 0 THEN
      v_reward_granted := true;

      FOR i IN 1..v_rewards_to_issue LOOP
        v_reward_code := 'RWD-' || substring(gen_random_uuid()::text, 1, 8);
        INSERT INTO public.rewards (card_id, program_id, reward_type, reward_code, status, expires_at, reward)
        VALUES (
          p_card_id,
          p_program_id,
          'stamp_completion',
          v_reward_code,
          'available',
          now() + interval '30 days',
          v_program.reward
        );
      END LOOP;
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

  -- Record the claim only when the bonus was actually granted. The
  -- cross-identity dedup loophole (same person claiming under an account and
  -- an anon device on a different physical device) is closed at merge time
  -- inside merge_trusted_device_cards().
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

  IF v_program.program_type = 'stamps' THEN
    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'stamps_collected', v_new_stamps,
      'reward_granted', v_reward_granted,
      'reward_code', v_reward_code,
      'rewards_granted', v_rewards_to_issue,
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

-- Redeeming rewards now requires an authenticated owner. Anonymous users must
-- sign up or sign in before redeeming.
CREATE OR REPLACE FUNCTION public.redeem_reward(p_reward_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reward public.rewards%ROWTYPE;
  v_card public.customer_cards%ROWTYPE;
  v_program public.loyalty_programs%ROWTYPE;
  v_new_stamps int;
  v_event_id uuid;
  v_caller_id uuid;
BEGIN
  v_caller_id := auth.uid();

  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'auth_required');
  END IF;

  SELECT * INTO v_reward
  FROM public.rewards
  WHERE id = p_reward_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_found');
  END IF;

  IF v_reward.status != 'available' THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_available');
  END IF;

  IF v_reward.expires_at IS NOT NULL AND v_reward.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_expired');
  END IF;

  SELECT * INTO v_card
  FROM public.customer_cards
  WHERE id = v_reward.card_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'card_not_found');
  END IF;

  IF v_card.customer_id IS NULL OR v_card.customer_id != v_caller_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_authorized');
  END IF;

  SELECT * INTO v_program
  FROM public.loyalty_programs
  WHERE id = v_reward.program_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'program_not_found');
  END IF;

  IF v_program.stamp_target IS NULL OR v_program.stamp_target <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_program_target');
  END IF;

  IF v_card.current_stamps < v_program.stamp_target THEN
    RETURN jsonb_build_object('success', false, 'error', 'insufficient_stamps');
  END IF;

  UPDATE public.rewards
  SET status = 'redeemed', redeemed_at = now()
  WHERE id = p_reward_id;

  INSERT INTO public.loyalty_events (
    card_id,
    program_id,
    event_type,
    source,
    value,
    metadata
  )
  VALUES (
    v_card.id,
    v_reward.program_id,
    'redeem',
    'manual',
    v_program.stamp_target,
    jsonb_build_object('reward_id', p_reward_id, 'reward_code', v_reward.reward_code)
  )
  RETURNING id INTO v_event_id;

  v_new_stamps := v_card.current_stamps - v_program.stamp_target;

  UPDATE public.customer_cards
  SET current_stamps = v_new_stamps,
      updated_at = now()
  WHERE id = v_card.id;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'reward_id', p_reward_id,
    'stamps_remaining', v_new_stamps
  );
END;
$$;

DROP POLICY IF EXISTS "Anonymous can view own rewards" ON public.rewards;

REVOKE ALL ON public.account_devices FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.summarize_anonymous_device_cards(text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.merge_trusted_device_cards(uuid, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.promote_authenticated_collection_device(uuid, text) FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reconcile_device_on_auth(text) TO authenticated;
