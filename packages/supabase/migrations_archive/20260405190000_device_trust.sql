-- =============================================================================
-- 025: Device trust for secure anonymous stamp recovery
-- Adds account_devices plus auth-time reconciliation and authenticated
-- collection trust rotation helpers.
-- =============================================================================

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
  v_merge_result jsonb := jsonb_build_object('merged_count', 0);
  v_merged_count integer := 0;
BEGIN
  v_user_id := (SELECT auth.uid());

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
    SET is_current = (device_id = p_device_id), last_seen_at = now()
    WHERE user_id = v_user_id;

    IF v_card_count > 0 THEN
      v_merge_result := public.merge_anonymous_cards(v_user_id, p_device_id);
      v_merged_count := coalesce((v_merge_result ->> 'merged_count')::integer, 0);

      UPDATE public.account_devices
      SET last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', v_merged_count,
        'merged_stamps', v_stamp_count,
        'blocked_cards', 0,
        'blocked_stamps', 0
      );
    END IF;

    RETURN jsonb_build_object(
      'status', 'trusted_empty_account',
      'merged_cards', 0,
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  IF v_current_device IS NOT NULL AND v_current_device = p_device_id THEN
    IF v_card_count > 0 THEN
      v_merge_result := public.merge_anonymous_cards(v_user_id, p_device_id);
      v_merged_count := coalesce((v_merge_result ->> 'merged_count')::integer, 0);

      UPDATE public.account_devices
      SET last_seen_at = now(),
          last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', v_merged_count,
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
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'blocked_untrusted',
    'merged_cards', 0,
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
  v_merge_result jsonb := jsonb_build_object('merged_count', 0);
  v_card_count integer := 0;
  v_stamp_count integer := 0;
  v_merged_count integer := 0;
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
    v_merge_result := public.merge_anonymous_cards(p_user_id, p_device_id);
    v_merged_count := coalesce((v_merge_result ->> 'merged_count')::integer, 0);

    UPDATE public.account_devices
    SET last_merge_at = now()
    WHERE user_id = p_user_id
      AND device_id = p_device_id;
  END IF;

  RETURN jsonb_build_object(
    'merged_cards', v_merged_count,
    'merged_stamps', v_stamp_count
  );
END;
$$;

REVOKE ALL ON public.account_devices FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.summarize_anonymous_device_cards(text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.promote_authenticated_collection_device(uuid, text) FROM anon, authenticated;
