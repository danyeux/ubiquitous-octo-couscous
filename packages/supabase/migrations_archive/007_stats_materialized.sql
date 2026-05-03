-- =============================================================================
-- 007: Materialized View for Business Stats
-- Pre-aggregated daily statistics for dashboard performance
-- =============================================================================

CREATE MATERIALIZED VIEW IF NOT EXISTS public.business_stats_daily AS
SELECT
  lp.business_id,
  date_trunc('day', le.created_at)::date AS stat_date,
  lp.id AS program_id,
  lp.name AS program_name,
  lp.program_type,
  count(le.id) AS total_events,
  count(le.id) FILTER (WHERE le.event_type = 'stamp') AS stamp_events,
  count(le.id) FILTER (WHERE le.event_type = 'points_earn') AS points_earn_events,
  count(le.id) FILTER (WHERE le.event_type = 'points_redeem') AS points_redeem_events,
  coalesce(sum(le.value) FILTER (WHERE le.event_type = 'stamp'), 0) AS total_stamps,
  coalesce(sum(le.value) FILTER (WHERE le.event_type = 'points_earn'), 0) AS total_points_earned,
  coalesce(sum(le.value) FILTER (WHERE le.event_type = 'points_redeem'), 0) AS total_points_redeemed,
  count(DISTINCT le.card_id) AS unique_cards,
  count(le.id) FILTER (WHERE le.source = 'nfc') AS nfc_events,
  count(le.id) FILTER (WHERE le.source = 'qr') AS qr_events,
  count(le.id) FILTER (WHERE le.source = 'pos_api') AS pos_api_events,
  count(le.id) FILTER (WHERE le.source = 'web_widget') AS widget_events,
  count(le.id) FILTER (WHERE le.source = 'manual') AS manual_events
FROM public.loyalty_events le
JOIN public.loyalty_programs lp ON lp.id = le.program_id
GROUP BY lp.business_id, stat_date, lp.id, lp.name, lp.program_type
WITH NO DATA;

-- Unique index required for REFRESH MATERIALIZED VIEW CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_stats_daily_pk
  ON public.business_stats_daily (business_id, stat_date, program_id);

CREATE INDEX IF NOT EXISTS idx_business_stats_daily_date
  ON public.business_stats_daily (stat_date DESC);

CREATE INDEX IF NOT EXISTS idx_business_stats_daily_business
  ON public.business_stats_daily (business_id, stat_date DESC);

-- Function to refresh the materialized view (called by pg_cron or edge function)
CREATE OR REPLACE FUNCTION public.refresh_business_stats()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.business_stats_daily;
END;
$$;

COMMENT ON MATERIALIZED VIEW public.business_stats_daily IS
  'Pre-aggregated daily stats per business per program. Refresh via public.refresh_business_stats().';
