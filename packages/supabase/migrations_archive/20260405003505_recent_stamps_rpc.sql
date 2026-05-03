-- RPC to get recent stamp events for a business with customer info.
-- Bypasses PostgREST relation join which fails on partitioned tables (no FK).

CREATE OR REPLACE FUNCTION public.get_recent_stamps(
  p_business_id uuid,
  p_limit int DEFAULT 10
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
  FROM (
    SELECT
      le.id,
      le.source,
      le.value,
      le.created_at,
      jsonb_build_object(
        'current_stamps', cc.current_stamps,
        'is_anonymous', cc.is_anonymous,
        'customer', CASE
          WHEN cc.customer_id IS NOT NULL THEN (
            SELECT jsonb_build_object('full_name', p.full_name, 'email', p.email)
            FROM public.profiles p WHERE p.id = cc.customer_id
          )
          ELSE NULL
        END
      ) AS card
    FROM public.loyalty_events le
    JOIN public.loyalty_programs lp ON lp.id = le.program_id
    JOIN public.customer_cards cc ON cc.id = le.card_id
    WHERE lp.business_id = p_business_id
      AND le.event_type = 'stamp'
    ORDER BY le.created_at DESC
    LIMIT p_limit
  ) t;
$$;
