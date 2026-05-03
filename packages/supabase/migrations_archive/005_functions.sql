-- =============================================================================
-- 005: PostgreSQL Functions
-- Core business logic executed server-side for consistency and performance
-- =============================================================================

-- ---------------------------------------------------------------------------
-- process_collection_event
-- Main entry point for recording a stamp/points collection.
-- Called from edge functions after source-specific validation.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_collection_event(
  p_program_id   uuid,
  p_card_id      uuid,
  p_event_type   text,
  p_source       text,
  p_value        int DEFAULT 1,
  p_metadata     jsonb DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program       public.loyalty_programs%ROWTYPE;
  v_card          public.customer_cards%ROWTYPE;
  v_event_id      uuid;
  v_reward_granted boolean := false;
  v_reward_code   text;
  v_new_stamps    int;
  v_new_points    numeric;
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

  IF NOT v_program.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program is not active');
  END IF;

  -- Insert the loyalty event
  INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
  VALUES (p_card_id, p_program_id, p_event_type, p_source, p_value, p_metadata)
  RETURNING id INTO v_event_id;

  -- Update card based on program type
  IF v_program.program_type = 'stamps' THEN
    v_new_stamps := v_card.current_stamps + p_value;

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
      'reward_code', v_reward_code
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
      'reward_granted', false
    );
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Unknown program type');
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- merge_anonymous_cards
-- Merges device-based anonymous cards into an authenticated user's account.
-- Called when a user signs in and has previously collected stamps anonymously.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.merge_anonymous_cards(
  p_customer_id  uuid,
  p_device_id    text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_anon_card     public.customer_cards%ROWTYPE;
  v_existing_card public.customer_cards%ROWTYPE;
  v_merged_count  int := 0;
BEGIN
  -- Find all anonymous cards for this device
  FOR v_anon_card IN
    SELECT * FROM public.customer_cards
    WHERE device_id = p_device_id
      AND is_anonymous = true
    FOR UPDATE
  LOOP
    -- Check if user already has a card for the same program
    SELECT * INTO v_existing_card
    FROM public.customer_cards
    WHERE customer_id = p_customer_id
      AND program_id = v_anon_card.program_id
    FOR UPDATE;

    IF FOUND THEN
      -- Merge stamps/points into existing card
      UPDATE public.customer_cards
      SET
        current_stamps = v_existing_card.current_stamps + v_anon_card.current_stamps,
        current_points = v_existing_card.current_points + v_anon_card.current_points,
        updated_at = now()
      WHERE id = v_existing_card.id;

      -- Record merge event
      INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
      VALUES (
        v_existing_card.id,
        v_anon_card.program_id,
        'merge',
        'merge',
        v_anon_card.current_stamps + v_anon_card.current_points::int,
        jsonb_build_object('merged_from_card', v_anon_card.id, 'device_id', p_device_id)
      );

      -- Transfer any rewards from anon card to existing card
      UPDATE public.rewards
      SET card_id = v_existing_card.id
      WHERE card_id = v_anon_card.id;

      -- Delete the anonymous card
      DELETE FROM public.customer_cards WHERE id = v_anon_card.id;
    ELSE
      -- Claim the anonymous card
      UPDATE public.customer_cards
      SET
        customer_id = p_customer_id,
        is_anonymous = false,
        device_id = NULL,
        anonymous_expires_at = NULL,
        updated_at = now()
      WHERE id = v_anon_card.id;
    END IF;

    v_merged_count := v_merged_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'merged_count', v_merged_count,
    'customer_id', p_customer_id
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- calculate_business_stats
-- Returns aggregated statistics for a business across all programs.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calculate_business_stats(p_business_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_stats jsonb;
BEGIN
  SELECT jsonb_build_object(
    'business_id', p_business_id,
    'total_programs', (
      SELECT count(*) FROM public.loyalty_programs WHERE business_id = p_business_id
    ),
    'active_programs', (
      SELECT count(*) FROM public.loyalty_programs WHERE business_id = p_business_id AND is_active = true
    ),
    'total_cards', (
      SELECT count(*) FROM public.customer_cards cc
      JOIN public.loyalty_programs lp ON lp.id = cc.program_id
      WHERE lp.business_id = p_business_id
    ),
    'active_cards_30d', (
      SELECT count(*) FROM public.customer_cards cc
      JOIN public.loyalty_programs lp ON lp.id = cc.program_id
      WHERE lp.business_id = p_business_id
        AND cc.updated_at >= now() - interval '30 days'
    ),
    'total_events', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
    ),
    'events_today', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('day', now())
    ),
    'events_this_week', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('week', now())
    ),
    'events_this_month', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('month', now())
    ),
    'total_rewards_granted', (
      SELECT count(*) FROM public.rewards r
      JOIN public.loyalty_programs lp ON lp.id = r.program_id
      WHERE lp.business_id = p_business_id
    ),
    'total_rewards_redeemed', (
      SELECT count(*) FROM public.rewards r
      JOIN public.loyalty_programs lp ON lp.id = r.program_id
      WHERE lp.business_id = p_business_id AND r.status = 'redeemed'
    ),
    'calculated_at', now()
  ) INTO v_stats;

  RETURN v_stats;
END;
$$;
