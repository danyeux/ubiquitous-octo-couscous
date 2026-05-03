-- =============================================================================
-- Tighten function privileges and replace broad anonymous card reads with RPCs
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_visible_stamp_cards(p_device_id text DEFAULT NULL)
RETURNS TABLE (
  card_id uuid,
  program_id uuid,
  business_id uuid,
  reward text,
  current_stamps integer,
  target_stamps integer,
  is_anonymous boolean,
  card_theme jsonb,
  has_available_reward boolean,
  oldest_available_reward_id uuid,
  oldest_available_reward text,
  oldest_available_reward_code text,
  oldest_available_reward_expires_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH visible_cards AS (
    SELECT
      cc.id,
      cc.program_id,
      lp.business_id,
      lp.reward,
      cc.current_stamps,
      coalesce(lp.stamp_target, 10) AS target_stamps,
      cc.is_anonymous,
      lp.card_theme
    FROM public.customer_cards cc
    JOIN public.loyalty_programs lp ON lp.id = cc.program_id
    WHERE (
      auth.uid() IS NOT NULL
      AND cc.customer_id = auth.uid()
    )
    OR (
      auth.uid() IS NULL
      AND p_device_id IS NOT NULL
      AND length(trim(p_device_id)) > 0
      AND cc.device_id = p_device_id
      AND cc.is_anonymous = true
    )
  ), ranked_rewards AS (
    SELECT
      r.card_id,
      r.id,
      coalesce(r.reward, lp.reward) AS reward,
      r.reward_code,
      r.expires_at,
      row_number() OVER (PARTITION BY r.card_id ORDER BY r.created_at, r.id) AS rank_order,
      count(*) OVER (PARTITION BY r.card_id) AS available_reward_count
    FROM public.rewards r
    JOIN public.loyalty_programs lp ON lp.id = r.program_id
    WHERE r.status = 'available'
      AND (r.expires_at IS NULL OR r.expires_at > now())
  )
  SELECT
    vc.id AS card_id,
    vc.program_id,
    vc.business_id,
    vc.reward,
    vc.current_stamps,
    vc.target_stamps,
    vc.is_anonymous,
    vc.card_theme,
    coalesce(rr.available_reward_count, 0) > 0 AS has_available_reward,
    -- Anonymous callers cannot redeem (redeem_reward requires auth.uid()),
    -- so reward identifiers are hidden for them. The reward label is still
    -- returned so the UI can say "You've earned X, sign in to redeem".
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.id END AS oldest_available_reward_id,
    rr.reward AS oldest_available_reward,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.reward_code END AS oldest_available_reward_code,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.expires_at END AS oldest_available_reward_expires_at
  FROM visible_cards vc
  LEFT JOIN ranked_rewards rr
    ON rr.card_id = vc.id
   AND rr.rank_order = 1;
$$;

CREATE OR REPLACE FUNCTION public.get_card_redirect_target(
  p_card_id uuid,
  p_device_id text DEFAULT NULL
)
RETURNS TABLE (
  business_id uuid
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT lp.business_id
  FROM public.customer_cards cc
  JOIN public.loyalty_programs lp ON lp.id = cc.program_id
  WHERE cc.id = p_card_id
    AND (
      (auth.uid() IS NOT NULL AND cc.customer_id = auth.uid())
      OR (
        auth.uid() IS NULL
        AND p_device_id IS NOT NULL
        AND length(trim(p_device_id)) > 0
        AND cc.device_id = p_device_id
        AND cc.is_anonymous = true
      )
    );
$$;

DROP POLICY IF EXISTS "Anonymous can view own cards by device_id" ON public.customer_cards;

REVOKE EXECUTE ON FUNCTION public.process_collection_event(uuid, uuid, text, text, numeric, jsonb, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.redeem_reward(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reconcile_device_on_auth(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.promote_authenticated_collection_device(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.merge_trusted_device_cards(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.summarize_anonymous_device_cards(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reconcile_device_on_auth(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_reward(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_visible_stamp_cards(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_card_redirect_target(uuid, text) TO anon, authenticated;
