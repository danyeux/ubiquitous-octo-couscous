-- RPC to get daily stamp counts for a business (last N days)
-- Returns live data from loyalty_events, no materialized view dependency.

CREATE OR REPLACE FUNCTION public.get_daily_activity(
  p_business_id uuid,
  p_since date DEFAULT (current_date - interval '1 year')::date
)
RETURNS TABLE(stat_date date, total_stamps bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    (le.created_at AT TIME ZONE 'UTC')::date AS stat_date,
    coalesce(sum(le.value), 0)::bigint AS total_stamps
  FROM public.loyalty_events le
  JOIN public.loyalty_programs lp ON lp.id = le.program_id
  WHERE lp.business_id = p_business_id
    AND le.event_type = 'stamp'
    AND le.created_at >= p_since::timestamptz
  GROUP BY 1
  ORDER BY 1;
$$;
