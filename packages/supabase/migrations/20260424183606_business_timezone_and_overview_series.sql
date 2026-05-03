ALTER TABLE public.businesses
ADD COLUMN IF NOT EXISTS timezone text;

UPDATE public.businesses
SET timezone = CASE
  WHEN country_code = 'CZ' THEN 'Europe/Prague'
  ELSE 'UTC'
END
WHERE timezone IS NULL;

ALTER TABLE public.businesses
ALTER COLUMN timezone SET DEFAULT 'UTC';

ALTER TABLE public.businesses
ALTER COLUMN timezone SET NOT NULL;

CREATE OR REPLACE FUNCTION public.register_business(
  p_business_name text,
  p_slug text,
  p_country text DEFAULT 'CZ'::text,
  p_currency text DEFAULT 'CZK'::text,
  p_timezone text DEFAULT 'UTC'::text
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_business_id uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM public.businesses WHERE owner_id = v_user_id) THEN
    RAISE EXCEPTION 'User already owns a business';
  END IF;

  BEGIN
    PERFORM timezone(p_timezone, now());
  EXCEPTION
    WHEN OTHERS THEN
      RAISE EXCEPTION 'Unsupported timezone';
  END;

  INSERT INTO public.businesses (owner_id, name, slug, country_code, currency_code, timezone)
  VALUES (v_user_id, p_business_name, p_slug, p_country, p_currency, p_timezone)
  RETURNING id INTO v_business_id;

  PERFORM public.generate_business_aes_key(v_business_id);

  UPDATE public.profiles SET role = 'business_owner' WHERE id = v_user_id;

  RETURN v_business_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_overview_metric_series(p_business_id uuid)
 RETURNS TABLE(range_key text, metric_key text, bucket_start timestamp with time zone, bucket_value bigint, is_complete boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_timezone text;
  v_program_ids uuid[] := '{}'::uuid[];
BEGIN
  SELECT b.timezone
  INTO v_timezone
  FROM public.businesses b
  WHERE b.id = p_business_id
    AND b.owner_id = auth.uid();

  IF v_timezone IS NULL THEN
    RETURN;
  END IF;

  BEGIN
    PERFORM timezone(v_timezone, now());
  EXCEPTION
    WHEN OTHERS THEN
      RAISE EXCEPTION 'Unsupported timezone';
  END;

  SELECT coalesce(array_agg(id), '{}'::uuid[])
  INTO v_program_ids
  FROM public.loyalty_programs
  WHERE business_id = p_business_id;

  RETURN QUERY
  WITH params AS (
    SELECT
      p_business_id AS business_id,
      v_timezone AS tz,
      v_program_ids AS program_ids,
      now() AS now_utc,
      (now() AT TIME ZONE v_timezone) AS local_now,
      date_trunc('hour', now() AT TIME ZONE v_timezone) AS current_hour_local,
      date_trunc('day', now() AT TIME ZONE v_timezone) AS current_day_local,
      date_trunc('week', now() AT TIME ZONE v_timezone) AS current_week_local,
      date_trunc('month', now() AT TIME ZONE v_timezone) AS current_month_local,
      (date_trunc('month', now() AT TIME ZONE v_timezone) - interval '11 month') AS all_start_local
  ),
  today_buckets AS (
    SELECT
      'today'::text AS range_key,
      bucket_local,
      (bucket_local AT TIME ZONE params.tz) AS bucket_start,
      bucket_local < params.current_hour_local AS is_complete,
      bucket_local > params.current_hour_local AS is_future
    FROM params,
    LATERAL generate_series(
      params.current_day_local,
      params.current_day_local + interval '23 hour',
      interval '1 hour'
    ) AS bucket_local
  ),
  week_buckets AS (
    SELECT
      'week'::text AS range_key,
      bucket_local,
      (bucket_local AT TIME ZONE params.tz) AS bucket_start,
      bucket_local < params.current_day_local AS is_complete,
      bucket_local > params.current_day_local AS is_future
    FROM params,
    LATERAL generate_series(
      params.current_week_local,
      params.current_week_local + interval '6 day',
      interval '1 day'
    ) AS bucket_local
  ),
  month_buckets AS (
    SELECT
      'month'::text AS range_key,
      bucket_local,
      (bucket_local AT TIME ZONE params.tz) AS bucket_start,
      bucket_local < params.current_day_local AS is_complete,
      bucket_local > params.current_day_local AS is_future
    FROM params,
    LATERAL generate_series(
      params.current_month_local,
      (params.current_month_local + interval '1 month' - interval '1 day')::timestamp,
      interval '1 day'
    ) AS bucket_local
  ),
  all_buckets AS (
    SELECT
      'all'::text AS range_key,
      bucket_local,
      (bucket_local AT TIME ZONE params.tz) AS bucket_start,
      bucket_local < params.current_month_local AS is_complete,
      false AS is_future
    FROM params,
    LATERAL generate_series(
      params.all_start_local,
      params.current_month_local,
      interval '1 month'
    ) AS bucket_local
  ),
  buckets AS (
    SELECT * FROM today_buckets
    UNION ALL
    SELECT * FROM week_buckets
    UNION ALL
    SELECT * FROM month_buckets
    UNION ALL
    SELECT * FROM all_buckets
  ),
  stamp_series AS (
    SELECT
      b.range_key,
      b.bucket_local,
      sum(le.value)::bigint AS bucket_value
    FROM buckets b
    JOIN params p ON true
    LEFT JOIN public.loyalty_events le
      ON le.program_id = ANY (p.program_ids)
      AND le.event_type = 'stamp'
      AND (
        CASE
          WHEN b.range_key = 'today' THEN date_trunc('hour', le.created_at AT TIME ZONE p.tz)
          WHEN b.range_key IN ('week', 'month') THEN date_trunc('day', le.created_at AT TIME ZONE p.tz)
          ELSE date_trunc('month', le.created_at AT TIME ZONE p.tz)
        END
      ) = b.bucket_local
    GROUP BY b.range_key, b.bucket_local
  ),
  first_visit_series AS (
    SELECT
      b.range_key,
      b.bucket_local,
      count(cc.id)::bigint AS bucket_value
    FROM buckets b
    JOIN params p ON true
    LEFT JOIN public.customer_cards cc
      ON cc.program_id = ANY (p.program_ids)
      AND (
        CASE
          WHEN b.range_key = 'today' THEN date_trunc('hour', cc.created_at AT TIME ZONE p.tz)
          WHEN b.range_key IN ('week', 'month') THEN date_trunc('day', cc.created_at AT TIME ZONE p.tz)
          ELSE date_trunc('month', cc.created_at AT TIME ZONE p.tz)
        END
      ) = b.bucket_local
    GROUP BY b.range_key, b.bucket_local
  ),
  return_visit_series AS (
    SELECT
      b.range_key,
      b.bucket_local,
      count(DISTINCT le.card_id)::bigint AS bucket_value
    FROM buckets b
    JOIN params p ON true
    LEFT JOIN public.loyalty_events le
      ON le.program_id = ANY (p.program_ids)
      AND le.event_type = 'stamp'
      AND (
        CASE
          WHEN b.range_key = 'today' THEN date_trunc('hour', le.created_at AT TIME ZONE p.tz)
          WHEN b.range_key IN ('week', 'month') THEN date_trunc('day', le.created_at AT TIME ZONE p.tz)
          ELSE date_trunc('month', le.created_at AT TIME ZONE p.tz)
        END
      ) = b.bucket_local
    LEFT JOIN public.customer_cards cc
      ON cc.id = le.card_id
      AND cc.created_at < b.bucket_start
    WHERE cc.id IS NOT NULL
    GROUP BY b.range_key, b.bucket_local
  ),
  redeemed_series AS (
    SELECT
      b.range_key,
      b.bucket_local,
      count(r.id)::bigint AS bucket_value
    FROM buckets b
    JOIN params p ON true
    LEFT JOIN public.rewards r
      ON r.program_id = ANY (p.program_ids)
      AND r.status = 'redeemed'
      AND r.redeemed_at IS NOT NULL
      AND (
        CASE
          WHEN b.range_key = 'today' THEN date_trunc('hour', r.redeemed_at AT TIME ZONE p.tz)
          WHEN b.range_key IN ('week', 'month') THEN date_trunc('day', r.redeemed_at AT TIME ZONE p.tz)
          ELSE date_trunc('month', r.redeemed_at AT TIME ZONE p.tz)
        END
      ) = b.bucket_local
    GROUP BY b.range_key, b.bucket_local
  )
  SELECT
    b.range_key,
    series.metric_key,
    b.bucket_start,
    CASE
      WHEN b.is_future THEN NULL
      ELSE coalesce(series.bucket_value, 0)
    END AS bucket_value,
    b.is_complete
  FROM buckets b
  JOIN LATERAL (
    VALUES
      ('stamps'::text, (SELECT ss.bucket_value FROM stamp_series ss WHERE ss.range_key = b.range_key AND ss.bucket_local = b.bucket_local)),
      ('first_visits'::text, (SELECT fvs.bucket_value FROM first_visit_series fvs WHERE fvs.range_key = b.range_key AND fvs.bucket_local = b.bucket_local)),
      ('return_visits'::text, (SELECT rvs.bucket_value FROM return_visit_series rvs WHERE rvs.range_key = b.range_key AND rvs.bucket_local = b.bucket_local)),
      ('redeemed'::text, (SELECT rs.bucket_value FROM redeemed_series rs WHERE rs.range_key = b.range_key AND rs.bucket_local = b.bucket_local))
  ) AS series(metric_key, bucket_value) ON true
  ORDER BY b.range_key, b.bucket_start, series.metric_key;
END;
$function$;
