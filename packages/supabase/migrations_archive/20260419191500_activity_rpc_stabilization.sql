-- =============================================================================
-- 028: Stabilize paginated activity for partitioned loyalty events
-- Replace PostgREST embedded joins with an RPC that returns a ready-to-render shape.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_paginated_activity(
  p_business_id uuid,
  p_limit int DEFAULT 25,
  p_offset int DEFAULT 0,
  p_source text DEFAULT NULL,
  p_action text DEFAULT NULL,
  p_since timestamptz DEFAULT NULL
)
RETURNS TABLE (
  event_id uuid,
  event_type text,
  source text,
  value numeric,
  created_at timestamptz,
  action_type text,
  program_reward text,
  customer_email text,
  customer_full_name text,
  is_anonymous boolean,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH base_events AS (
    SELECT
      le.id AS event_id,
      le.event_type,
      le.source,
      le.value,
      le.created_at,
      CASE
        WHEN le.event_type = 'redeem' THEN 'redemption'
        WHEN cc.created_at IS NOT NULL
          AND abs(extract(epoch FROM (le.created_at - cc.created_at))) < 5 THEN 'first_visit'
        ELSE 'return_visit'
      END AS action_type,
      lp.reward AS program_reward,
      p.email AS customer_email,
      p.full_name AS customer_full_name,
      coalesce(cc.is_anonymous, true) AS is_anonymous
    FROM public.loyalty_events le
    JOIN public.loyalty_programs lp ON lp.id = le.program_id
    LEFT JOIN public.customer_cards cc ON cc.id = le.card_id
    LEFT JOIN public.profiles p ON p.id = cc.customer_id
    WHERE lp.business_id = p_business_id
      AND (p_source IS NULL OR le.source = p_source)
      AND (p_since IS NULL OR le.created_at >= p_since)
  ),
  filtered_events AS (
    SELECT *
    FROM base_events
    WHERE (
      p_action IS NULL
      OR p_action = 'all'
      OR action_type = p_action
    )
  )
  SELECT
    event_id,
    event_type,
    source,
    value,
    created_at,
    action_type,
    program_reward,
    customer_email,
    customer_full_name,
    is_anonymous,
    count(*) OVER () AS total_count
  FROM filtered_events
  ORDER BY created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;
