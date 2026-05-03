-- =============================================================================
-- 017: Partition RLS + Security Hardening
-- Fixes: RLS on partition tables, mutable search_path, admin policy perf,
--        missing FK index
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Enable RLS on ALL existing loyalty_events partitions
--    PostgreSQL does not inherit RLS from parent to partitions automatically.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  partition_name text;
BEGIN
  FOR partition_name IN
    SELECT inhrelid::regclass::text
    FROM pg_inherits
    WHERE inhparent = 'public.loyalty_events'::regclass
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', partition_name);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Fix create_loyalty_events_partition() to:
--    a) Enable RLS on newly created partitions
--    b) Set immutable search_path (fixes Supabase advisor WARN)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_loyalty_events_partition()
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  next_month date;
  partition_name text;
  end_date date;
BEGIN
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

  -- Enable RLS on the new partition (not inherited from parent)
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', partition_name);
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Optimize admin policies: add auth.uid() IS NOT NULL guard
--    Prevents calling is_admin() SECURITY DEFINER function for anon requests.
-- ---------------------------------------------------------------------------

-- profiles
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- businesses
DROP POLICY IF EXISTS "Admins can view all businesses" ON public.businesses;
CREATE POLICY "Admins can view all businesses"
  ON public.businesses FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update all businesses" ON public.businesses;
CREATE POLICY "Admins can update all businesses"
  ON public.businesses FOR UPDATE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete businesses" ON public.businesses;
CREATE POLICY "Admins can delete businesses"
  ON public.businesses FOR DELETE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- loyalty_programs
DROP POLICY IF EXISTS "Admins can view all programs" ON public.loyalty_programs;
CREATE POLICY "Admins can view all programs"
  ON public.loyalty_programs FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update all programs" ON public.loyalty_programs;
CREATE POLICY "Admins can update all programs"
  ON public.loyalty_programs FOR UPDATE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete programs" ON public.loyalty_programs;
CREATE POLICY "Admins can delete programs"
  ON public.loyalty_programs FOR DELETE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- customer_cards
DROP POLICY IF EXISTS "Admins can view all cards" ON public.customer_cards;
CREATE POLICY "Admins can view all cards"
  ON public.customer_cards FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- loyalty_events
DROP POLICY IF EXISTS "Admins can view all events" ON public.loyalty_events;
CREATE POLICY "Admins can view all events"
  ON public.loyalty_events FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- rewards
DROP POLICY IF EXISTS "Admins can view all rewards" ON public.rewards;
CREATE POLICY "Admins can view all rewards"
  ON public.rewards FOR SELECT
  USING (auth.uid() IS NOT NULL AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update all rewards" ON public.rewards;
CREATE POLICY "Admins can update all rewards"
  ON public.rewards FOR UPDATE
  USING (auth.uid() IS NOT NULL AND public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Add missing index on used_qr_tokens.business_id (FK covering index)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_used_qr_tokens_business_id
  ON public.used_qr_tokens(business_id);
