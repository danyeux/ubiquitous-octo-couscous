-- Compensate event `value` when merge_trusted_device_cards corrects a
-- duplicate first_visit_double bonus.
--
-- The prior hardening pass (20260420150000) decremented the card balance at
-- merge time but left the anon event's raw `value` untouched, so consumers
-- of loyalty_events.value (get_paginated_activity, get_recent_stamps,
-- get_business_stats, get_daily_activity, business_stats_daily) silently
-- disagreed with the card balance. This migration:
--   (A) Backfills any events already compensated under the old body.
--   (B) Redefines merge_trusted_device_cards so future compensations
--       decrement `value` in the same UPDATE that writes the metadata
--       flags, keeping the canonical invariant
--         card.current_stamps = SUM(loyalty_events.value) - redeemed*target
--       intact across both live collection and merge paths.
--
-- The shared metadata key `value_adjusted_at_merge` is written by both the
-- backfill and the forward path, so the backfill is idempotent against
-- accidental re-runs.

-- Step A — idempotent backfill for events already compensated by the old body.
UPDATE public.loyalty_events
SET value = GREATEST(0, value - coalesce((metadata ->> 'compensation_stamps')::int, 0)),
    metadata = metadata || jsonb_build_object('value_adjusted_at_merge', true)
WHERE metadata ? 'compensated_first_visit_double'
  AND (metadata ->> 'compensated_first_visit_double')::boolean = true
  AND NOT coalesce((metadata ->> 'value_adjusted_at_merge')::boolean, false);

-- Step B — redefine merge_trusted_device_cards. The only diff vs the
-- baseline body is the compensation UPDATE block (decrements value +
-- writes value_adjusted_at_merge). Every other line is byte-identical.
CREATE OR REPLACE FUNCTION public.merge_trusted_device_cards(p_customer_id uuid, p_device_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
          v_stamps_to_transfer := GREATEST(0, v_anon_card.current_stamps - 1);
          v_compensated_bonuses := v_compensated_bonuses + 1;

          UPDATE public.loyalty_events
          SET value = GREATEST(0, value - 1),
              metadata = metadata || jsonb_build_object(
                    'compensated_first_visit_double', true,
                    'compensation_stamps', 1,
                    'value_adjusted_at_merge', true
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
$function$
;
