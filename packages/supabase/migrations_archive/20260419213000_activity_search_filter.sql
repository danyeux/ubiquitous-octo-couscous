-- =============================================================================
-- 030: Add customer name search to paginated activity RPC
-- Keeps search server-side so pagination and filtering remain correct.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_paginated_activity(
  p_business_id uuid,
  p_limit int DEFAULT 25,
  p_offset int DEFAULT 0,
  p_type text DEFAULT NULL,
  p_visit text DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_since timestamptz DEFAULT NULL,
  p_search text DEFAULT NULL
)
RETURNS TABLE (
  event_id uuid,
  type text,
  visit_type text,
  source text,
  value numeric,
  created_at timestamptz,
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
      CASE
        WHEN le.event_type = 'redeem' THEN 'redeem'
        ELSE 'collection'
      END AS type,
      CASE
        WHEN le.event_type = 'redeem' THEN NULL
        WHEN cc.created_at IS NOT NULL
          AND abs(extract(epoch FROM (le.created_at - cc.created_at))) < 5 THEN 'first_visit'
        ELSE 'return_visit'
      END AS visit_type,
      le.source,
      le.value,
      le.created_at,
      p.email AS customer_email,
      p.full_name AS customer_full_name,
      coalesce(cc.is_anonymous, true) AS is_anonymous
    FROM public.loyalty_events le
    JOIN public.loyalty_programs lp ON lp.id = le.program_id
    LEFT JOIN public.customer_cards cc ON cc.id = le.card_id
    LEFT JOIN public.profiles p ON p.id = cc.customer_id
    WHERE lp.business_id = p_business_id
      AND (p_since IS NULL OR le.created_at >= p_since)
      AND (p_search IS NULL OR p.full_name ILIKE '%' || p_search || '%')
  ),
  filtered_events AS (
    SELECT *
    FROM base_events
    WHERE (p_type IS NULL OR type = p_type)
      AND (p_visit IS NULL OR visit_type = p_visit)
      AND (p_source IS NULL OR source = p_source)
  )
  SELECT
    event_id,
    type,
    visit_type,
    source,
    value,
    created_at,
    customer_email,
    customer_full_name,
    is_anonymous,
    count(*) OVER () AS total_count
  FROM filtered_events
  ORDER BY created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;
