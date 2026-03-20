-- =============================================================================
-- 003: Partitioning for loyalty_events
-- Partition by month on created_at for efficient time-range queries
-- =============================================================================

-- Drop the existing loyalty_events table and recreate as partitioned
-- Note: In production, this migration would run before any data exists.

DROP TABLE IF EXISTS public.loyalty_events CASCADE;

CREATE TABLE public.loyalty_events (
  id          uuid NOT NULL DEFAULT uuid_generate_v4(),
  card_id     uuid NOT NULL,
  program_id  uuid NOT NULL,
  event_type  text NOT NULL,
  source      text NOT NULL CHECK (source IN ('nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'merge')),
  value       int NOT NULL DEFAULT 1,
  metadata    jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

ALTER TABLE public.loyalty_events ENABLE ROW LEVEL SECURITY;

-- Add foreign key constraints (cannot reference partitioned table PK easily,
-- so we add them as non-inheritable constraints on the parent)
-- card_id FK is enforced at the application level for partitioned tables.

-- Create partitions for the current year and next year
-- In production, a cron job creates future partitions automatically.
DO $$
DECLARE
  yr int;
  mo int;
  start_date date;
  end_date date;
  partition_name text;
BEGIN
  FOR yr IN 2024..2026 LOOP
    FOR mo IN 1..12 LOOP
      start_date := make_date(yr, mo, 1);
      end_date := start_date + interval '1 month';
      partition_name := format('loyalty_events_%s_%s', yr, lpad(mo::text, 2, '0'));

      EXECUTE format(
        'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.loyalty_events FOR VALUES FROM (%L) TO (%L)',
        partition_name,
        start_date,
        end_date
      );
    END LOOP;
  END LOOP;
END;
$$;

-- Default partition for events outside the pre-created range
CREATE TABLE IF NOT EXISTS public.loyalty_events_default
  PARTITION OF public.loyalty_events DEFAULT;

-- Create a function to auto-create future partitions (called by pg_cron)
CREATE OR REPLACE FUNCTION public.create_loyalty_events_partition()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  next_month date;
  partition_name text;
  end_date date;
BEGIN
  -- Create partition for 2 months ahead (ensures we always have future partitions ready)
  next_month := date_trunc('month', now() + interval '2 months')::date;
  end_date := next_month + interval '1 month';
  partition_name := format('loyalty_events_%s_%s',
    extract(year from next_month)::int,
    lpad(extract(month from next_month)::int::text, 2, '0')
  );

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.loyalty_events FOR VALUES FROM (%L) TO (%L)',
    partition_name,
    next_month,
    end_date
  );
END;
$$;
