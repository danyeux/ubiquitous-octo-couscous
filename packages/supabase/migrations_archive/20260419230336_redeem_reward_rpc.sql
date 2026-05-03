-- =============================================================================
-- Create redeem_reward() RPC
-- Atomic SECURITY DEFINER function for redeeming available rewards.
-- Deducts stamp_target from current_stamps and creates a loyalty_event.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.redeem_reward(p_reward_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reward   public.rewards%ROWTYPE;
  v_card     public.customer_cards%ROWTYPE;
  v_program  public.loyalty_programs%ROWTYPE;
  v_new_stamps int;
  v_event_id uuid;
  v_caller_id uuid;
BEGIN
  v_caller_id := auth.uid();

  -- Lock and validate reward
  SELECT * INTO v_reward FROM public.rewards
  WHERE id = p_reward_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_found');
  END IF;
  IF v_reward.status != 'available' THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_available');
  END IF;
  IF v_reward.expires_at IS NOT NULL AND v_reward.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_expired');
  END IF;

  -- Lock card and verify ownership
  SELECT * INTO v_card FROM public.customer_cards
  WHERE id = v_reward.card_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'card_not_found');
  END IF;
  IF v_caller_id IS NOT NULL AND v_card.customer_id IS NOT NULL
     AND v_card.customer_id != v_caller_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_authorized');
  END IF;

  -- Fetch program for stamp_target
  SELECT * INTO v_program FROM public.loyalty_programs
  WHERE id = v_reward.program_id;

  -- 1. Update reward status (trg_validate_reward_redemption trigger validates atomically)
  UPDATE public.rewards
  SET status = 'redeemed', redeemed_at = now()
  WHERE id = p_reward_id;

  -- 2. Insert loyalty_event with event_type='redeem', source='manual'
  INSERT INTO public.loyalty_events
    (card_id, program_id, event_type, source, value, metadata)
  VALUES (
    v_card.id, v_reward.program_id, 'redeem', 'manual',
    COALESCE(v_program.stamp_target, 0),
    jsonb_build_object('reward_id', p_reward_id, 'reward_code', v_reward.reward_code)
  ) RETURNING id INTO v_event_id;

  -- 3. Subtract stamp_target from current_stamps (floor at 0)
  v_new_stamps := GREATEST(v_card.current_stamps - COALESCE(v_program.stamp_target, 0), 0);
  UPDATE public.customer_cards
  SET current_stamps = v_new_stamps, updated_at = now()
  WHERE id = v_card.id;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'reward_id', p_reward_id,
    'stamps_remaining', v_new_stamps
  );
END;
$$;