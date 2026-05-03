-- Card theme v2 + BonusCard data shape.
--
-- 1. Normalize all loyalty_programs.card_theme rows to the v2 shape
--    (theme_mode + primary/secondary in basic mode, granular fields kept in
--    advanced mode). Removes accent_color / empty_stamp_color and folds
--    rounded/square into circle. Test users get re-rendered correctly.
--
-- 2. Update get_visible_stamp_cards() to surface business_name, logo_url and
--    avatar_url so the mobile BonusCard can render its header without a
--    second round-trip per card.

-- ---------------------------------------------------------------------------
-- 1. card_theme migration
-- ---------------------------------------------------------------------------

-- Pick the v2 mode: rows that already had concrete theming → advanced, empty
-- rows → basic with the default primary color so the editor toggle has a
-- valid starting state.
UPDATE public.loyalty_programs
SET card_theme = CASE
  WHEN card_theme IS NULL OR card_theme = '{}'::jsonb THEN
    jsonb_build_object(
      'theme_mode', 'basic',
      'primary_color', '#4F46E5',
      'stamp_icon', 'check',
      'stamp_shape', 'auto'
    )
  ELSE jsonb_strip_nulls(
    jsonb_build_object(
      'theme_mode', 'advanced',
      'card_bg_color', card_theme->>'card_bg_color',
      'filled_stamp_color', card_theme->>'filled_stamp_color',
      'filled_stamp_bg', COALESCE(card_theme->>'filled_stamp_bg', card_theme->>'accent_color'),
      'empty_stamp_bg', COALESCE(card_theme->>'empty_stamp_bg', card_theme->>'empty_stamp_color'),
      'complete_border_color', card_theme->>'complete_border_color',
      'stamp_icon', card_theme->>'stamp_icon',
      'stamp_shape', CASE
        WHEN card_theme->>'stamp_shape' IN ('rounded', 'square') THEN 'circle'
        WHEN card_theme->>'stamp_shape' IS NULL THEN 'auto'
        ELSE card_theme->>'stamp_shape'
      END
    )
  )
END
WHERE card_theme IS NULL
   OR card_theme = '{}'::jsonb
   OR NOT (card_theme ? 'theme_mode');

-- ---------------------------------------------------------------------------
-- 2. get_visible_stamp_cards — add business_name, logo_url, avatar_url
-- ---------------------------------------------------------------------------
-- DROP first because RETURNS TABLE shape is changing.

DROP FUNCTION IF EXISTS public.get_visible_stamp_cards(text);

CREATE OR REPLACE FUNCTION public.get_visible_stamp_cards(p_device_id text DEFAULT NULL::text)
 RETURNS TABLE(
   card_id uuid,
   program_id uuid,
   business_id uuid,
   business_name text,
   business_logo_url text,
   business_avatar_url text,
   reward text,
   current_stamps integer,
   target_stamps integer,
   is_anonymous boolean,
   card_theme jsonb,
   has_available_reward boolean,
   oldest_available_reward_id uuid,
   oldest_available_reward text,
   oldest_available_reward_code text,
   oldest_available_reward_expires_at timestamp with time zone
 )
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH visible_cards AS (
    SELECT
      cc.id,
      cc.program_id,
      lp.business_id,
      b.name AS business_name,
      b.logo_url AS business_logo_url,
      b.avatar_url AS business_avatar_url,
      lp.reward,
      cc.current_stamps,
      coalesce(lp.stamp_target, 10) AS target_stamps,
      cc.is_anonymous,
      lp.card_theme
    FROM public.customer_cards cc
    JOIN public.loyalty_programs lp ON lp.id = cc.program_id
    JOIN public.businesses b ON b.id = lp.business_id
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
    vc.business_name,
    vc.business_logo_url,
    vc.business_avatar_url,
    vc.reward,
    vc.current_stamps,
    vc.target_stamps,
    vc.is_anonymous,
    vc.card_theme,
    coalesce(rr.available_reward_count, 0) > 0 AS has_available_reward,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.id END AS oldest_available_reward_id,
    rr.reward AS oldest_available_reward,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.reward_code END AS oldest_available_reward_code,
    CASE WHEN vc.is_anonymous THEN NULL ELSE rr.expires_at END AS oldest_available_reward_expires_at
  FROM visible_cards vc
  LEFT JOIN ranked_rewards rr
    ON rr.card_id = vc.id
   AND rr.rank_order = 1;
$function$
;

REVOKE ALL ON FUNCTION public.get_visible_stamp_cards(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_visible_stamp_cards(text) TO anon, authenticated;
