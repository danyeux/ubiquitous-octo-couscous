-- =============================================================================
-- 022: Loyalty event partition policies
-- Ensures partition tables receive the same RLS policies as the parent table.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.apply_loyalty_events_partition_policies(
  p_partition_schema text,
  p_partition_table text
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  qualified_partition text := format('%I.%I', p_partition_schema, p_partition_table);
BEGIN
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', qualified_partition);

  EXECUTE format('DROP POLICY IF EXISTS "Customers can view own events" ON %s', qualified_partition);
  EXECUTE format(
    'CREATE POLICY "Customers can view own events" ON %s FOR SELECT USING (
      card_id IN (SELECT id FROM public.customer_cards WHERE customer_id = (SELECT auth.uid()))
    )',
    qualified_partition
  );

  EXECUTE format('DROP POLICY IF EXISTS "Business owners can view program events" ON %s', qualified_partition);
  EXECUTE format(
    'CREATE POLICY "Business owners can view program events" ON %s FOR SELECT USING (
      program_id IN (
        SELECT lp.id FROM public.loyalty_programs lp
        JOIN public.businesses b ON b.id = lp.business_id
        WHERE b.owner_id = (SELECT auth.uid())
      )
    )',
    qualified_partition
  );

  EXECUTE format('DROP POLICY IF EXISTS "Admins can view all events" ON %s', qualified_partition);
  EXECUTE format(
    'CREATE POLICY "Admins can view all events" ON %s FOR SELECT USING (
      auth.uid() IS NOT NULL AND public.is_admin()
    )',
    qualified_partition
  );
END;
$$;

DO $$
DECLARE
  partition_record record;
BEGIN
  FOR partition_record IN
    SELECT ns.nspname AS partition_schema, cls.relname AS partition_table
    FROM pg_inherits inh
    JOIN pg_class cls ON cls.oid = inh.inhrelid
    JOIN pg_namespace ns ON ns.oid = cls.relnamespace
    WHERE inh.inhparent = 'public.loyalty_events'::regclass
  LOOP
    PERFORM public.apply_loyalty_events_partition_policies(
      partition_record.partition_schema,
      partition_record.partition_table
    );
  END LOOP;

  PERFORM public.apply_loyalty_events_partition_policies('public', 'loyalty_events_default');
END;
$$;

CREATE OR REPLACE FUNCTION public.create_loyalty_events_partition()
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  next_month date;
  partition_table text;
  end_date date;
BEGIN
  next_month := date_trunc('month', now() + interval '2 months')::date;
  end_date := next_month + interval '1 month';
  partition_table := format(
    'loyalty_events_%s_%s',
    extract(year from next_month)::int,
    lpad(extract(month from next_month)::int::text, 2, '0')
  );

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.loyalty_events FOR VALUES FROM (%L) TO (%L)',
    partition_table,
    next_month,
    end_date
  );

  PERFORM public.apply_loyalty_events_partition_policies('public', partition_table);
END;
$$;
