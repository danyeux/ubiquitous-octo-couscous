-- =============================================================================
-- BonusCard Baseline Migration
-- Generated: 2026-04-20
-- Supersedes all migrations through 20260420200714_harden_reward_merge_2026_04_20
-- Source: production catalog extraction (MCP)
-- =============================================================================

SET client_min_messages = warning;
SET check_function_bodies = off;


-- =============================================================================
-- SECTION 2: Extensions
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
-- pg_graphql and supabase_vault are installed by Supabase platform automatically


-- =============================================================================
-- SECTION 3: Tables (parent partitioned first, then regular, alphabetical)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.loyalty_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL,
  program_id uuid NOT NULL,
  event_type text NOT NULL,
  source text NOT NULL,
  value numeric NOT NULL DEFAULT 1,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
) PARTITION BY RANGE (created_at);

CREATE TABLE IF NOT EXISTS public.account_devices (
  user_id uuid NOT NULL,
  device_id text NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  last_seen_at timestamp with time zone NOT NULL DEFAULT now(),
  last_authenticated_collection_at timestamp with time zone,
  last_merge_at timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.business_api_keys (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  key_hash text NOT NULL,
  key_prefix text NOT NULL,
  name text NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}'::text[],
  is_active boolean NOT NULL DEFAULT true,
  last_used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_modifier_claims (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  modifier_code text NOT NULL,
  customer_id uuid,
  device_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_webhooks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  url text NOT NULL,
  events text[] NOT NULL DEFAULT '{}'::text[],
  secret_ref text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  logo_url text,
  country_code text NOT NULL DEFAULT 'US'::text,
  currency_code text NOT NULL DEFAULT 'USD'::text,
  subscription_tier text NOT NULL DEFAULT 'free'::text,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  vault_secret_id uuid
);

CREATE TABLE IF NOT EXISTS public.customer_cards (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL,
  customer_id uuid,
  device_id text,
  current_stamps integer NOT NULL DEFAULT 0,
  current_points numeric NOT NULL DEFAULT 0,
  is_anonymous boolean NOT NULL DEFAULT true,
  anonymous_expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.loyalty_programs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  reward text NOT NULL,
  program_type text NOT NULL,
  collection_methods text[] NOT NULL DEFAULT '{}'::text[],
  stamp_target integer,
  point_ratio numeric,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  modifiers jsonb NOT NULL DEFAULT '{}'::jsonb,
  card_theme jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.nfc_tags (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  program_id uuid NOT NULL,
  tag_uid text NOT NULL,
  aes_key_ref text,
  counter integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL,
  email text NOT NULL,
  full_name text,
  avatar_url text,
  locale text NOT NULL DEFAULT 'en'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  role text NOT NULL DEFAULT 'user'::text
);

CREATE TABLE IF NOT EXISTS public.qr_configs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL,
  secret_key_ref text NOT NULL,
  rotation_interval_seconds integer NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rate_limit_counters (
  key text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  window_start timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rewards (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL,
  program_id uuid NOT NULL,
  reward_type text NOT NULL,
  reward_code text NOT NULL,
  status text NOT NULL DEFAULT 'available'::text,
  redeemed_at timestamp with time zone,
  expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  reward text
);

CREATE TABLE IF NOT EXISTS public.used_qr_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  token text NOT NULL,
  business_id uuid NOT NULL,
  used_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.widget_configs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL,
  allowed_origins text[] NOT NULL DEFAULT '{}'::text[],
  theme jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);


-- =============================================================================
-- SECTION 4: Partitions (2026 monthly + default)
-- =============================================================================
-- Pre-2026 partitions removed 2026-04-20 — project launched in 2026, no prior data existed.
-- Future partitions are auto-created by public.create_loyalty_events_partition() (called
-- via scheduled edge function / pg_cron; see docs/ai/06-backend-conventions.md).

CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_01 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2026-02-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_02 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-02-01 00:00:00+00') TO ('2026-03-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_03 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-03-01 00:00:00+00') TO ('2026-04-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_04 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-04-01 00:00:00+00') TO ('2026-05-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_05 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-05-01 00:00:00+00') TO ('2026-06-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_06 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-06-01 00:00:00+00') TO ('2026-07-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_07 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-07-01 00:00:00+00') TO ('2026-08-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_08 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-08-01 00:00:00+00') TO ('2026-09-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_09 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-09-01 00:00:00+00') TO ('2026-10-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_10 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-10-01 00:00:00+00') TO ('2026-11-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_11 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_2026_12 PARTITION OF public.loyalty_events FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS public.loyalty_events_default PARTITION OF public.loyalty_events DEFAULT;


-- =============================================================================
-- SECTION 5: Non-FK Constraints (PKs, UNIQUEs, CHECKs)
-- =============================================================================

-- Primary Keys
ALTER TABLE public.account_devices ADD CONSTRAINT account_devices_pkey PRIMARY KEY (user_id, device_id);
ALTER TABLE public.business_api_keys ADD CONSTRAINT business_api_keys_pkey PRIMARY KEY (id);
ALTER TABLE public.business_modifier_claims ADD CONSTRAINT business_modifier_claims_pkey PRIMARY KEY (id);
ALTER TABLE public.business_webhooks ADD CONSTRAINT business_webhooks_pkey PRIMARY KEY (id);
ALTER TABLE public.businesses ADD CONSTRAINT businesses_pkey PRIMARY KEY (id);
ALTER TABLE public.customer_cards ADD CONSTRAINT customer_cards_pkey PRIMARY KEY (id);
ALTER TABLE public.loyalty_events ADD CONSTRAINT loyalty_events_pkey PRIMARY KEY (id, created_at);
ALTER TABLE public.loyalty_programs ADD CONSTRAINT loyalty_programs_pkey PRIMARY KEY (id);
ALTER TABLE public.nfc_tags ADD CONSTRAINT nfc_tags_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.qr_configs ADD CONSTRAINT qr_configs_pkey PRIMARY KEY (id);
ALTER TABLE public.rate_limit_counters ADD CONSTRAINT rate_limit_counters_pkey PRIMARY KEY (key);
ALTER TABLE public.rewards ADD CONSTRAINT rewards_pkey PRIMARY KEY (id);
ALTER TABLE public.used_qr_tokens ADD CONSTRAINT used_qr_tokens_pkey PRIMARY KEY (id);
ALTER TABLE public.widget_configs ADD CONSTRAINT widget_configs_pkey PRIMARY KEY (id);

-- Unique Constraints
ALTER TABLE public.business_api_keys ADD CONSTRAINT uq_business_api_keys_hash UNIQUE (key_hash);
ALTER TABLE public.businesses ADD CONSTRAINT businesses_slug_key UNIQUE (slug);
ALTER TABLE public.nfc_tags ADD CONSTRAINT nfc_tags_tag_uid_key UNIQUE (tag_uid);
ALTER TABLE public.rewards ADD CONSTRAINT rewards_reward_code_key UNIQUE (reward_code);
ALTER TABLE public.used_qr_tokens ADD CONSTRAINT uq_qr_token_business UNIQUE (token, business_id);

-- Check Constraints
ALTER TABLE public.business_modifier_claims ADD CONSTRAINT chk_business_modifier_claim_identity CHECK ((((customer_id IS NOT NULL) AND (device_id IS NULL)) OR ((customer_id IS NULL) AND (device_id IS NOT NULL))));
ALTER TABLE public.businesses ADD CONSTRAINT businesses_subscription_tier_check CHECK ((subscription_tier = ANY (ARRAY['free'::text, 'starter'::text, 'pro'::text])));
ALTER TABLE public.customer_cards ADD CONSTRAINT chk_card_identity CHECK ((((is_anonymous = true) AND (customer_id IS NULL)) OR ((is_anonymous = false) AND (customer_id IS NOT NULL))));
ALTER TABLE public.customer_cards ADD CONSTRAINT chk_points_non_negative CHECK ((current_points >= (0)::numeric));
ALTER TABLE public.customer_cards ADD CONSTRAINT chk_stamps_non_negative CHECK ((current_stamps >= 0));
ALTER TABLE public.loyalty_events ADD CONSTRAINT loyalty_events_source_check CHECK ((source = ANY (ARRAY['nfc'::text, 'qr'::text, 'pos_api'::text, 'web_widget'::text, 'manual'::text, 'merge'::text])));
ALTER TABLE public.loyalty_programs ADD CONSTRAINT chk_card_theme_valid CHECK ((jsonb_typeof(card_theme) = 'object'::text));
ALTER TABLE public.loyalty_programs ADD CONSTRAINT chk_modifiers_valid CHECK ((jsonb_typeof(modifiers) = 'object'::text));
ALTER TABLE public.loyalty_programs ADD CONSTRAINT chk_point_ratio_positive CHECK (((point_ratio IS NULL) OR (point_ratio > (0)::numeric)));
ALTER TABLE public.loyalty_programs ADD CONSTRAINT chk_stamp_target_positive CHECK (((stamp_target IS NULL) OR (stamp_target > 0)));
ALTER TABLE public.loyalty_programs ADD CONSTRAINT loyalty_programs_program_type_check CHECK ((program_type = ANY (ARRAY['stamps'::text, 'points'::text])));
ALTER TABLE public.profiles ADD CONSTRAINT chk_profiles_locale CHECK ((locale = ANY (ARRAY['cs'::text, 'en'::text])));
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['user'::text, 'business_owner'::text, 'admin'::text])));
ALTER TABLE public.rewards ADD CONSTRAINT rewards_status_check CHECK ((status = ANY (ARRAY['available'::text, 'redeemed'::text, 'expired'::text])));


-- =============================================================================
-- SECTION 6: Functions
-- =============================================================================

CREATE OR REPLACE FUNCTION public.apply_loyalty_events_partition_policies(p_partition_schema text, p_partition_table text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.atomic_nfc_counter_update(p_tag_uid text, p_new_counter integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_tag RECORD;
BEGIN
  UPDATE public.nfc_tags
  SET counter = p_new_counter, updated_at = now()
  WHERE tag_uid = p_tag_uid
    AND is_active = true
    AND counter < p_new_counter
  RETURNING id, business_id, program_id, aes_key_ref
  INTO v_tag;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_tag.id,
    'business_id', v_tag.business_id,
    'program_id', v_tag.program_id,
    'aes_key_ref', v_tag.aes_key_ref
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.business_has_active_program(p_business_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.loyalty_programs
    WHERE business_id = p_business_id AND is_active = true
  );
$function$
;

CREATE OR REPLACE FUNCTION public.calculate_business_stats(p_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_stats jsonb;
BEGIN
  SELECT jsonb_build_object(
    'business_id', p_business_id,
    'total_programs', (
      SELECT count(*) FROM public.loyalty_programs WHERE business_id = p_business_id
    ),
    'active_programs', (
      SELECT count(*) FROM public.loyalty_programs WHERE business_id = p_business_id AND is_active = true
    ),
    'total_cards', (
      SELECT count(*) FROM public.customer_cards cc
      JOIN public.loyalty_programs lp ON lp.id = cc.program_id
      WHERE lp.business_id = p_business_id
    ),
    'active_cards_30d', (
      SELECT count(*) FROM public.customer_cards cc
      JOIN public.loyalty_programs lp ON lp.id = cc.program_id
      WHERE lp.business_id = p_business_id
        AND cc.updated_at >= now() - interval '30 days'
    ),
    'total_events', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
    ),
    'events_today', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('day', now())
    ),
    'events_this_week', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('week', now())
    ),
    'events_this_month', (
      SELECT count(*) FROM public.loyalty_events le
      JOIN public.loyalty_programs lp ON lp.id = le.program_id
      WHERE lp.business_id = p_business_id
        AND le.created_at >= date_trunc('month', now())
    ),
    'total_rewards_granted', (
      SELECT count(*) FROM public.rewards r
      JOIN public.loyalty_programs lp ON lp.id = r.program_id
      WHERE lp.business_id = p_business_id
    ),
    'total_rewards_redeemed', (
      SELECT count(*) FROM public.rewards r
      JOIN public.loyalty_programs lp ON lp.id = r.program_id
      WHERE lp.business_id = p_business_id AND r.status = 'redeemed'
    ),
    'calculated_at', now()
  ) INTO v_stats;

  RETURN v_stats;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.calculate_overview_metrics(p_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_program_ids uuid[];
  v_now timestamptz := now();
  v_today timestamptz := date_trunc('day', v_now);
  v_yesterday timestamptz := v_today - interval '1 day';
  v_week timestamptz := date_trunc('week', v_now);
  v_prev_week timestamptz := v_week - interval '1 week';
  v_month timestamptz := date_trunc('month', v_now);
  v_prev_month timestamptz := v_month - interval '1 month';
  v_stamps jsonb;
  v_first_visits jsonb;
  v_return_visits jsonb;
  v_redeemed jsonb;
BEGIN
  SELECT array_agg(id) INTO v_program_ids
  FROM public.loyalty_programs
  WHERE business_id = p_business_id;

  IF v_program_ids IS NULL THEN
    RETURN jsonb_build_object('has_programs', false);
  END IF;

  SELECT jsonb_build_object(
    'today',      coalesce(sum(value) FILTER (WHERE created_at >= v_today), 0),
    'yesterday',  coalesce(sum(value) FILTER (WHERE created_at >= v_yesterday AND created_at < v_today), 0),
    'this_week',  coalesce(sum(value) FILTER (WHERE created_at >= v_week), 0),
    'prev_week',  coalesce(sum(value) FILTER (WHERE created_at >= v_prev_week AND created_at < v_week), 0),
    'this_month', coalesce(sum(value) FILTER (WHERE created_at >= v_month), 0),
    'prev_month', coalesce(sum(value) FILTER (WHERE created_at >= v_prev_month AND created_at < v_month), 0),
    'all_time',   coalesce(sum(value), 0)
  ) INTO v_stamps
  FROM public.loyalty_events
  WHERE program_id = ANY(v_program_ids) AND event_type = 'stamp';

  SELECT jsonb_build_object(
    'today',      count(*) FILTER (WHERE created_at >= v_today),
    'yesterday',  count(*) FILTER (WHERE created_at >= v_yesterday AND created_at < v_today),
    'this_week',  count(*) FILTER (WHERE created_at >= v_week),
    'prev_week',  count(*) FILTER (WHERE created_at >= v_prev_week AND created_at < v_week),
    'this_month', count(*) FILTER (WHERE created_at >= v_month),
    'prev_month', count(*) FILTER (WHERE created_at >= v_prev_month AND created_at < v_month),
    'all_time',   count(*)
  ) INTO v_first_visits
  FROM public.customer_cards
  WHERE program_id = ANY(v_program_ids);

  SELECT jsonb_build_object(
    'today',      count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_today AND cc.created_at < v_today),
    'yesterday',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_yesterday AND le.created_at < v_today AND cc.created_at < v_yesterday),
    'this_week',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_week AND cc.created_at < v_week),
    'prev_week',  count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_prev_week AND le.created_at < v_week AND cc.created_at < v_prev_week),
    'this_month', count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_month AND cc.created_at < v_month),
    'prev_month', count(DISTINCT le.card_id) FILTER (WHERE le.created_at >= v_prev_month AND le.created_at < v_month AND cc.created_at < v_prev_month),
    'all_time',   count(DISTINCT le.card_id) FILTER (WHERE cc.created_at < le.created_at)
  ) INTO v_return_visits
  FROM public.loyalty_events le
  JOIN public.customer_cards cc ON cc.id = le.card_id
  WHERE le.program_id = ANY(v_program_ids);

  SELECT jsonb_build_object(
    'today',      count(*) FILTER (WHERE redeemed_at >= v_today),
    'yesterday',  count(*) FILTER (WHERE redeemed_at >= v_yesterday AND redeemed_at < v_today),
    'this_week',  count(*) FILTER (WHERE redeemed_at >= v_week),
    'prev_week',  count(*) FILTER (WHERE redeemed_at >= v_prev_week AND redeemed_at < v_week),
    'this_month', count(*) FILTER (WHERE redeemed_at >= v_month),
    'prev_month', count(*) FILTER (WHERE redeemed_at >= v_prev_month AND redeemed_at < v_month),
    'all_time',   count(*)
  ) INTO v_redeemed
  FROM public.rewards
  WHERE program_id = ANY(v_program_ids) AND status = 'redeemed';

  RETURN jsonb_build_object(
    'has_programs', true,
    'stamps', v_stamps,
    'first_visits', v_first_visits,
    'return_visits', v_return_visits,
    'redeemed', v_redeemed
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.check_rate_limit(p_key text, p_max_requests integer, p_window_seconds integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_count   int;
  v_allowed boolean;
BEGIN
  -- Opportunistic cleanup: remove stale rows older than 2 hours
  DELETE FROM public.rate_limit_counters
  WHERE window_start < now() - interval '2 hours';

  -- Atomic upsert
  INSERT INTO public.rate_limit_counters (key, count, window_start)
  VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN public.rate_limit_counters.window_start + (p_window_seconds || ' seconds')::interval < now()
      THEN 1
      ELSE public.rate_limit_counters.count + 1
    END,
    window_start = CASE
      WHEN public.rate_limit_counters.window_start + (p_window_seconds || ' seconds')::interval < now()
      THEN now()
      ELSE public.rate_limit_counters.window_start
    END
  RETURNING count INTO v_count;

  v_allowed := v_count <= p_max_requests;

  RETURN jsonb_build_object(
    'allowed', v_allowed,
    'remaining', GREATEST(0, p_max_requests - v_count)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cleanup_deleted_account_data(p_card_ids uuid[] DEFAULT '{}'::uuid[], p_program_ids uuid[] DEFAULT '{}'::uuid[], p_vault_secret_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_deleted_events integer := 0;
  v_deleted_secrets integer := 0;
BEGIN
  IF coalesce(array_length(p_card_ids, 1), 0) > 0
    OR coalesce(array_length(p_program_ids, 1), 0) > 0 THEN
    DELETE FROM public.loyalty_events
    WHERE (
      coalesce(array_length(p_card_ids, 1), 0) > 0
      AND card_id = ANY (p_card_ids)
    )
    OR (
      coalesce(array_length(p_program_ids, 1), 0) > 0
      AND program_id = ANY (p_program_ids)
    );

    GET DIAGNOSTICS v_deleted_events = ROW_COUNT;
  END IF;

  IF coalesce(array_length(p_vault_secret_ids, 1), 0) > 0 THEN
    DELETE FROM vault.secrets
    WHERE id = ANY (p_vault_secret_ids);

    GET DIAGNOSTICS v_deleted_secrets = ROW_COUNT;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_matviews
    WHERE schemaname = 'public'
      AND matviewname = 'business_stats_daily'
  ) THEN
    REFRESH MATERIALIZED VIEW public.business_stats_daily;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'deleted_events', v_deleted_events,
    'deleted_vault_secrets', v_deleted_secrets
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cleanup_expired_qr_tokens()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.used_qr_tokens
  WHERE used_at < now() - interval '24 hours';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.create_loyalty_events_partition()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.generate_business_aes_key(p_business_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_key_hex     text;
  v_secret_id   uuid;
BEGIN
  v_key_hex := encode(extensions.gen_random_bytes(16), 'hex');

  v_secret_id := vault.create_secret(
    v_key_hex,
    'business_aes_' || p_business_id::text,
    'AES-128 key for business ' || p_business_id::text || ' (NFC CMAC + QR HMAC)'
  );

  UPDATE public.businesses
  SET vault_secret_id = v_secret_id, updated_at = now()
  WHERE id = p_business_id;

  RETURN v_secret_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_business_aes_key(p_business_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_secret_id   uuid;
  v_decrypted   text;
BEGIN
  SELECT vault_secret_id INTO v_secret_id
  FROM public.businesses
  WHERE id = p_business_id;

  IF v_secret_id IS NULL THEN
    RAISE EXCEPTION 'No vault key found for business %', p_business_id;
  END IF;

  SELECT decrypted_secret INTO v_decrypted
  FROM vault.decrypted_secrets
  WHERE id = v_secret_id;

  IF v_decrypted IS NULL THEN
    RAISE EXCEPTION 'Vault secret % not found or not decryptable', v_secret_id;
  END IF;

  RETURN v_decrypted;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_card_redirect_target(p_card_id uuid, p_device_id text DEFAULT NULL::text)
 RETURNS TABLE(business_id uuid)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT lp.business_id
  FROM public.customer_cards cc
  JOIN public.loyalty_programs lp ON lp.id = cc.program_id
  WHERE cc.id = p_card_id
    AND (
      (auth.uid() IS NOT NULL AND cc.customer_id = auth.uid())
      OR (
        auth.uid() IS NULL
        AND p_device_id IS NOT NULL
        AND length(trim(p_device_id)) > 0
        AND cc.device_id = p_device_id
        AND cc.is_anonymous = true
      )
    );
$function$
;

CREATE OR REPLACE FUNCTION public.get_daily_activity(p_business_id uuid, p_since date DEFAULT ((CURRENT_DATE - '1 year'::interval))::date)
 RETURNS TABLE(stat_date date, total_stamps bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_paginated_activity(p_business_id uuid, p_limit integer DEFAULT 25, p_offset integer DEFAULT 0, p_type text DEFAULT NULL::text, p_visit text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_since timestamp with time zone DEFAULT NULL::timestamp with time zone, p_search text DEFAULT NULL::text)
 RETURNS TABLE(event_id uuid, type text, visit_type text, source text, value numeric, created_at timestamp with time zone, customer_email text, customer_full_name text, is_anonymous boolean, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_recent_stamps(p_business_id uuid, p_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_vault_secret(p_secret_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_decrypted text;
BEGIN
  SELECT decrypted_secret INTO v_decrypted
  FROM vault.decrypted_secrets
  WHERE id = p_secret_id;

  IF v_decrypted IS NULL THEN
    RAISE EXCEPTION 'Vault secret % not found or not decryptable', p_secret_id;
  END IF;

  RETURN v_decrypted;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_visible_stamp_cards(p_device_id text DEFAULT NULL::text)
 RETURNS TABLE(card_id uuid, program_id uuid, business_id uuid, reward text, current_stamps integer, target_stamps integer, is_anonymous boolean, card_theme jsonb, has_available_reward boolean, oldest_available_reward_id uuid, oldest_available_reward text, oldest_available_reward_code text, oldest_available_reward_expires_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH visible_cards AS (
    SELECT
      cc.id,
      cc.program_id,
      lp.business_id,
      lp.reward,
      cc.current_stamps,
      coalesce(lp.stamp_target, 10) AS target_stamps,
      cc.is_anonymous,
      lp.card_theme
    FROM public.customer_cards cc
    JOIN public.loyalty_programs lp ON lp.id = cc.program_id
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

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.merge_trusted_device_cards(p_customer_id uuid, p_device_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_anon_card public.customer_cards%ROWTYPE;
  v_target_card public.customer_cards%ROWTYPE;
  v_program public.loyalty_programs%ROWTYPE;
  v_merged_cards integer := 0;
  v_claimed_cards integer := 0;
  v_merged_events integer := 0;
  v_transferred_rewards integer := 0;
  v_compensated_bonuses integer := 0;
  v_rows integer := 0;
  v_bonus_event_id uuid;
  v_customer_has_claim boolean;
  v_stamps_to_transfer integer;
  v_pre_thresholds integer;
  v_post_thresholds integer;
BEGIN
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'customer_id is required';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  FOR v_anon_card IN
    SELECT *
    FROM public.customer_cards
    WHERE device_id = p_device_id
      AND is_anonymous = true
    ORDER BY created_at, id
    FOR UPDATE
  LOOP
    SELECT * INTO v_program
    FROM public.loyalty_programs
    WHERE id = v_anon_card.program_id;

    v_stamps_to_transfer := v_anon_card.current_stamps;
    v_bonus_event_id := NULL;

    IF v_program.id IS NOT NULL AND v_program.program_type = 'stamps' THEN
      SELECT id INTO v_bonus_event_id
      FROM public.loyalty_events
      WHERE card_id = v_anon_card.id
        AND metadata -> 'applied_modifiers' @> '["first_visit_double"]'::jsonb
      ORDER BY created_at ASC, id ASC
      LIMIT 1;

      IF v_bonus_event_id IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.business_modifier_claims
          WHERE business_id = v_program.business_id
            AND modifier_code = 'first_visit_double'
            AND customer_id = p_customer_id
        ) INTO v_customer_has_claim;

        IF v_customer_has_claim THEN
          v_stamps_to_transfer := GREATEST(0, v_anon_card.current_stamps - 1);
          v_compensated_bonuses := v_compensated_bonuses + 1;

          UPDATE public.loyalty_events
          SET metadata = metadata || jsonb_build_object(
                'compensated_first_visit_double', true,
                'compensation_stamps', 1
              )
          WHERE id = v_bonus_event_id;

          IF v_program.stamp_target IS NOT NULL AND v_program.stamp_target > 0 THEN
            v_pre_thresholds := floor(v_anon_card.current_stamps::numeric / v_program.stamp_target)::int;
            v_post_thresholds := floor(v_stamps_to_transfer::numeric / v_program.stamp_target)::int;

            IF v_pre_thresholds > v_post_thresholds THEN
              UPDATE public.rewards
              SET status = 'expired', updated_at = now()
              WHERE id = (
                SELECT id FROM public.rewards
                WHERE card_id = v_anon_card.id
                  AND status = 'available'
                ORDER BY created_at DESC, id DESC
                LIMIT 1
              );
            END IF;
          END IF;
        ELSE
          INSERT INTO public.business_modifier_claims (business_id, modifier_code, customer_id)
          VALUES (v_program.business_id, 'first_visit_double', p_customer_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END IF;
    END IF;

    SELECT *
    INTO v_target_card
    FROM public.customer_cards
    WHERE program_id = v_anon_card.program_id
      AND customer_id = p_customer_id
    FOR UPDATE;

    IF NOT FOUND THEN
      UPDATE public.customer_cards
      SET customer_id = p_customer_id,
          is_anonymous = false,
          device_id = NULL,
          anonymous_expires_at = NULL,
          current_stamps = v_stamps_to_transfer,
          updated_at = now()
      WHERE id = v_anon_card.id;

      v_claimed_cards := v_claimed_cards + 1;
    ELSE
      UPDATE public.loyalty_events
      SET card_id = v_target_card.id
      WHERE card_id = v_anon_card.id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      v_merged_events := v_merged_events + v_rows;

      UPDATE public.rewards
      SET card_id = v_target_card.id
      WHERE card_id = v_anon_card.id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      v_transferred_rewards := v_transferred_rewards + v_rows;

      UPDATE public.customer_cards
      SET current_stamps = v_target_card.current_stamps + v_stamps_to_transfer,
          current_points = v_target_card.current_points + v_anon_card.current_points,
          created_at = LEAST(v_target_card.created_at, v_anon_card.created_at),
          updated_at = now()
      WHERE id = v_target_card.id;

      DELETE FROM public.customer_cards
      WHERE id = v_anon_card.id;
    END IF;

    v_merged_cards := v_merged_cards + 1;
  END LOOP;

  DELETE FROM public.business_modifier_claims
  WHERE device_id = p_device_id;

  RETURN jsonb_build_object(
    'success', true,
    'merged_cards', v_merged_cards,
    'claimed_cards', v_claimed_cards,
    'merged_events', v_merged_events,
    'transferred_rewards', v_transferred_rewards,
    'compensated_bonuses', v_compensated_bonuses
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.process_collection_event(p_program_id uuid, p_card_id uuid, p_event_type text, p_source text, p_value numeric DEFAULT 1, p_metadata jsonb DEFAULT '{}'::jsonb, p_customer_id uuid DEFAULT NULL::uuid, p_device_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_program public.loyalty_programs%ROWTYPE;
  v_card public.customer_cards%ROWTYPE;
  v_event_id uuid;
  v_reward_granted boolean := false;
  v_reward_code text;
  v_new_stamps int;
  v_old_thresholds int := 0;
  v_new_thresholds int := 0;
  v_rewards_to_issue int := 0;
  v_new_points numeric;
  v_effective_value numeric;
  v_bonus_amounts int[] := '{}';
  v_bonus_names text[] := '{}';
  v_total_bonus int := 0;
  v_stack_bonuses boolean := false;
  v_period text;
  v_required int;
  v_streak_stamps int;
  v_streak_count bigint;
  v_chance numeric;
  v_best_idx int;
  v_applied_names text[] := '{}';
  v_enriched_meta jsonb;
  v_customer_has_business_history boolean := false;
  v_device_has_business_history boolean := false;
BEGIN
  SELECT * INTO v_card FROM public.customer_cards WHERE id = p_card_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card not found');
  END IF;

  SELECT * INTO v_program FROM public.loyalty_programs WHERE id = p_program_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program not found');
  END IF;

  IF v_card.program_id != p_program_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card does not belong to program');
  END IF;

  IF NOT v_program.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Program is not active');
  END IF;

  v_effective_value := p_value;

  IF v_program.program_type = 'stamps' AND v_program.modifiers != '{}'::jsonb THEN
    v_stack_bonuses := COALESCE((v_program.modifiers ->> 'stack_bonuses')::boolean, false);

    IF COALESCE((v_program.modifiers -> 'first_visit_double' ->> 'enabled')::boolean, false) THEN
      IF p_customer_id IS NOT NULL THEN
        SELECT (
          EXISTS (
            SELECT 1
            FROM public.business_modifier_claims
            WHERE business_id = v_program.business_id
              AND modifier_code = 'first_visit_double'
              AND customer_id = p_customer_id
          )
          OR EXISTS (
            SELECT 1
            FROM public.loyalty_events le
            JOIN public.customer_cards cc ON cc.id = le.card_id
            JOIN public.loyalty_programs lp ON lp.id = le.program_id
            WHERE cc.customer_id = p_customer_id
              AND lp.business_id = v_program.business_id
              AND le.event_type = 'stamp'
          )
        )
        INTO v_customer_has_business_history;

        IF p_device_id IS NOT NULL THEN
          SELECT (
            EXISTS (
              SELECT 1
              FROM public.business_modifier_claims
              WHERE business_id = v_program.business_id
                AND modifier_code = 'first_visit_double'
                AND device_id = p_device_id
            )
            OR EXISTS (
              SELECT 1
              FROM public.loyalty_events le
              JOIN public.customer_cards cc ON cc.id = le.card_id
              JOIN public.loyalty_programs lp ON lp.id = le.program_id
              WHERE cc.device_id = p_device_id
                AND cc.is_anonymous = true
                AND lp.business_id = v_program.business_id
                AND le.event_type = 'stamp'
            )
          )
          INTO v_device_has_business_history;
        END IF;

        IF NOT (v_customer_has_business_history OR v_device_has_business_history) THEN
          v_bonus_amounts := array_append(v_bonus_amounts, 1);
          v_bonus_names := array_append(v_bonus_names, 'first_visit_double');
        END IF;
      ELSIF p_device_id IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1
          FROM public.business_modifier_claims
          WHERE business_id = v_program.business_id
            AND modifier_code = 'first_visit_double'
            AND device_id = p_device_id
        ) THEN
          v_bonus_amounts := array_append(v_bonus_amounts, 1);
          v_bonus_names := array_append(v_bonus_names, 'first_visit_double');
        END IF;
      END IF;
    END IF;

    IF COALESCE((v_program.modifiers -> 'streak_bonus' ->> 'enabled')::boolean, false) THEN
      v_period := v_program.modifiers -> 'streak_bonus' ->> 'period';
      v_required := (v_program.modifiers -> 'streak_bonus' ->> 'required_streak')::int;
      v_streak_stamps := COALESCE((v_program.modifiers -> 'streak_bonus' ->> 'bonus_stamps')::int, 1);
      IF v_period IS NOT NULL AND v_required IS NOT NULL AND v_required >= 2 THEN
        SELECT count(DISTINCT date_trunc(v_period, le.created_at))
        INTO v_streak_count
        FROM public.loyalty_events le
        WHERE le.card_id = p_card_id
          AND le.event_type = 'stamp'
          AND le.created_at >= date_trunc(v_period, now()) - (v_required - 1) * ('1 ' || v_period)::interval
          AND le.created_at < date_trunc(v_period, now());
        IF v_streak_count >= v_required - 1 THEN
          v_bonus_amounts := array_append(v_bonus_amounts, v_streak_stamps);
          v_bonus_names := array_append(v_bonus_names, 'streak_bonus');
        END IF;
      END IF;
    END IF;

    IF COALESCE((v_program.modifiers -> 'lucky_double' ->> 'enabled')::boolean, false) THEN
      v_chance := COALESCE((v_program.modifiers -> 'lucky_double' ->> 'chance_percent')::numeric, 0);
      IF v_chance > 0 AND random() * 100 < v_chance THEN
        v_bonus_amounts := array_append(v_bonus_amounts, 1);
        v_bonus_names := array_append(v_bonus_names, 'lucky_double');
      END IF;
    END IF;

    IF array_length(v_bonus_amounts, 1) IS NOT NULL AND array_length(v_bonus_amounts, 1) > 0 THEN
      IF v_stack_bonuses THEN
        FOR i IN 1..array_length(v_bonus_amounts, 1) LOOP
          v_total_bonus := v_total_bonus + v_bonus_amounts[i];
        END LOOP;
        v_applied_names := v_bonus_names;
      ELSE
        v_best_idx := 1;
        FOR i IN 1..array_length(v_bonus_amounts, 1) LOOP
          IF v_bonus_amounts[i] > v_bonus_amounts[v_best_idx] THEN
            v_best_idx := i;
          END IF;
        END LOOP;
        v_total_bonus := v_bonus_amounts[v_best_idx];
        v_applied_names := ARRAY[v_bonus_names[v_best_idx]];
      END IF;
      v_effective_value := p_value + v_total_bonus;
    END IF;
  END IF;

  IF v_total_bonus > 0 THEN
    v_enriched_meta := p_metadata || jsonb_build_object(
      'base_value', p_value,
      'effective_value', v_effective_value,
      'applied_modifiers', to_jsonb(v_applied_names),
      'stack_bonuses', v_stack_bonuses
    );
  ELSE
    v_enriched_meta := p_metadata;
  END IF;

  INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
  VALUES (p_card_id, p_program_id, p_event_type, p_source, v_effective_value, v_enriched_meta)
  RETURNING id INTO v_event_id;

  IF v_program.program_type = 'stamps' THEN
    v_new_stamps := v_card.current_stamps + v_effective_value;

    IF v_program.stamp_target IS NOT NULL AND v_program.stamp_target > 0 THEN
      v_old_thresholds := floor(v_card.current_stamps::numeric / v_program.stamp_target)::int;
      v_new_thresholds := floor(v_new_stamps::numeric / v_program.stamp_target)::int;
      v_rewards_to_issue := GREATEST(v_new_thresholds - v_old_thresholds, 0);
    END IF;

    IF v_rewards_to_issue > 0 THEN
      v_reward_granted := true;

      FOR i IN 1..v_rewards_to_issue LOOP
        v_reward_code := 'RWD-' || substring(gen_random_uuid()::text, 1, 8);
        INSERT INTO public.rewards (card_id, program_id, reward_type, reward_code, status, expires_at, reward)
        VALUES (
          p_card_id,
          p_program_id,
          'stamp_completion',
          v_reward_code,
          'available',
          now() + interval '30 days',
          v_program.reward
        );
      END LOOP;
    END IF;

    UPDATE public.customer_cards
    SET current_stamps = v_new_stamps, updated_at = now()
    WHERE id = p_card_id;
  ELSE
    v_new_points := v_card.current_points + p_value;

    UPDATE public.customer_cards
    SET current_points = v_new_points, updated_at = now()
    WHERE id = p_card_id;
  END IF;

  IF 'first_visit_double' = ANY(v_applied_names) THEN
    IF p_customer_id IS NOT NULL THEN
      INSERT INTO public.business_modifier_claims (business_id, modifier_code, customer_id)
      VALUES (v_program.business_id, 'first_visit_double', p_customer_id)
      ON CONFLICT DO NOTHING;
    ELSIF p_device_id IS NOT NULL THEN
      INSERT INTO public.business_modifier_claims (business_id, modifier_code, device_id)
      VALUES (v_program.business_id, 'first_visit_double', p_device_id)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  IF v_program.program_type = 'stamps' THEN
    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'stamps_collected', v_new_stamps,
      'reward_granted', v_reward_granted,
      'reward_code', v_reward_code,
      'rewards_granted', v_rewards_to_issue,
      'effective_value', v_effective_value,
      'applied_modifiers', to_jsonb(v_applied_names)
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'card_id', p_card_id,
    'points_balance', v_new_points,
    'reward_granted', false,
    'effective_value', p_value,
    'applied_modifiers', '[]'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.promote_authenticated_collection_device(p_user_id uuid, p_device_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_card_count integer := 0;
  v_stamp_count integer := 0;
  v_merge_result jsonb := jsonb_build_object(
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0
  );
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id is required';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  INSERT INTO public.account_devices (
    user_id,
    device_id,
    is_current,
    created_at,
    last_seen_at,
    last_authenticated_collection_at
  )
  VALUES (
    p_user_id,
    p_device_id,
    false,
    now(),
    now(),
    now()
  )
  ON CONFLICT (user_id, device_id) DO UPDATE
  SET last_seen_at = now(),
      last_authenticated_collection_at = now();

  UPDATE public.account_devices
  SET is_current = false
  WHERE user_id = p_user_id
    AND device_id <> p_device_id
    AND is_current = true;

  UPDATE public.account_devices
  SET is_current = true,
      last_seen_at = now(),
      last_authenticated_collection_at = now()
  WHERE user_id = p_user_id
    AND device_id = p_device_id;

  SELECT card_count, stamp_count
  INTO v_card_count, v_stamp_count
  FROM public.summarize_anonymous_device_cards(p_device_id);

  IF v_card_count > 0 THEN
    v_merge_result := public.merge_trusted_device_cards(p_user_id, p_device_id);

    UPDATE public.account_devices
    SET last_merge_at = now()
    WHERE user_id = p_user_id
      AND device_id = p_device_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'promoted',
    'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
    'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
    'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
    'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
    'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
    'merged_stamps', v_stamp_count
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reconcile_device_on_auth(p_device_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_has_cards boolean;
  v_has_devices boolean;
  v_current_device text;
  v_card_count integer := 0;
  v_stamp_count integer := 0;
  v_merge_result jsonb := jsonb_build_object(
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0
  );
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'device_id is required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.customer_cards WHERE customer_id = v_user_id
  ) INTO v_has_cards;

  SELECT EXISTS (
    SELECT 1 FROM public.account_devices WHERE user_id = v_user_id
  ) INTO v_has_devices;

  SELECT device_id
  INTO v_current_device
  FROM public.account_devices
  WHERE user_id = v_user_id
    AND is_current = true
  LIMIT 1;

  INSERT INTO public.account_devices (user_id, device_id, is_current, last_seen_at)
  VALUES (v_user_id, p_device_id, false, now())
  ON CONFLICT (user_id, device_id) DO UPDATE
  SET last_seen_at = now();

  SELECT card_count, stamp_count
  INTO v_card_count, v_stamp_count
  FROM public.summarize_anonymous_device_cards(p_device_id);

  IF NOT v_has_devices AND NOT v_has_cards THEN
    UPDATE public.account_devices
    SET is_current = (device_id = p_device_id),
        last_seen_at = now()
    WHERE user_id = v_user_id;

    IF v_card_count > 0 THEN
      v_merge_result := public.merge_trusted_device_cards(v_user_id, p_device_id);

      UPDATE public.account_devices
      SET last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
        'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
        'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
        'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
        'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
        'merged_stamps', v_stamp_count,
        'blocked_cards', 0,
        'blocked_stamps', 0
      );
    END IF;

    RETURN jsonb_build_object(
      'status', 'trusted_empty_account',
      'merged_cards', 0,
      'claimed_cards', 0,
      'merged_events', 0,
      'transferred_rewards', 0,
      'compensated_bonuses', 0,
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  IF v_current_device IS NOT NULL AND v_current_device = p_device_id THEN
    IF v_card_count > 0 THEN
      v_merge_result := public.merge_trusted_device_cards(v_user_id, p_device_id);

      UPDATE public.account_devices
      SET last_seen_at = now(),
          last_merge_at = now()
      WHERE user_id = v_user_id
        AND device_id = p_device_id;

      RETURN jsonb_build_object(
        'status', 'merged',
        'merged_cards', coalesce((v_merge_result ->> 'merged_cards')::integer, 0),
        'claimed_cards', coalesce((v_merge_result ->> 'claimed_cards')::integer, 0),
        'merged_events', coalesce((v_merge_result ->> 'merged_events')::integer, 0),
        'transferred_rewards', coalesce((v_merge_result ->> 'transferred_rewards')::integer, 0),
        'compensated_bonuses', coalesce((v_merge_result ->> 'compensated_bonuses')::integer, 0),
        'merged_stamps', v_stamp_count,
        'blocked_cards', 0,
        'blocked_stamps', 0
      );
    END IF;

    UPDATE public.account_devices
    SET last_seen_at = now()
    WHERE user_id = v_user_id
      AND device_id = p_device_id;

    RETURN jsonb_build_object(
      'status', 'no_anonymous_cards',
      'merged_cards', 0,
      'claimed_cards', 0,
      'merged_events', 0,
      'transferred_rewards', 0,
      'compensated_bonuses', 0,
      'merged_stamps', 0,
      'blocked_cards', 0,
      'blocked_stamps', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'blocked_untrusted',
    'merged_cards', 0,
    'claimed_cards', 0,
    'merged_events', 0,
    'transferred_rewards', 0,
    'compensated_bonuses', 0,
    'merged_stamps', 0,
    'blocked_cards', v_card_count,
    'blocked_stamps', v_stamp_count
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.redeem_reward(p_reward_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_reward public.rewards%ROWTYPE;
  v_card public.customer_cards%ROWTYPE;
  v_program public.loyalty_programs%ROWTYPE;
  v_new_stamps int;
  v_event_id uuid;
  v_caller_id uuid;
BEGIN
  v_caller_id := auth.uid();

  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'auth_required');
  END IF;

  SELECT * INTO v_reward
  FROM public.rewards
  WHERE id = p_reward_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_found');
  END IF;

  IF v_reward.status != 'available' THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_not_available');
  END IF;

  IF v_reward.expires_at IS NOT NULL AND v_reward.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'reward_expired');
  END IF;

  SELECT * INTO v_card
  FROM public.customer_cards
  WHERE id = v_reward.card_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'card_not_found');
  END IF;

  IF v_card.customer_id IS NULL OR v_card.customer_id != v_caller_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_authorized');
  END IF;

  SELECT * INTO v_program
  FROM public.loyalty_programs
  WHERE id = v_reward.program_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'program_not_found');
  END IF;

  IF v_program.stamp_target IS NULL OR v_program.stamp_target <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_program_target');
  END IF;

  IF v_card.current_stamps < v_program.stamp_target THEN
    RETURN jsonb_build_object('success', false, 'error', 'insufficient_stamps');
  END IF;

  UPDATE public.rewards
  SET status = 'redeemed', redeemed_at = now()
  WHERE id = p_reward_id;

  INSERT INTO public.loyalty_events (
    card_id,
    program_id,
    event_type,
    source,
    value,
    metadata
  )
  VALUES (
    v_card.id,
    v_reward.program_id,
    'redeem',
    'manual',
    v_program.stamp_target,
    jsonb_build_object('reward_id', p_reward_id, 'reward_code', v_reward.reward_code)
  )
  RETURNING id INTO v_event_id;

  v_new_stamps := v_card.current_stamps - v_program.stamp_target;

  UPDATE public.customer_cards
  SET current_stamps = v_new_stamps,
      updated_at = now()
  WHERE id = v_card.id;

  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_event_id,
    'reward_id', p_reward_id,
    'stamps_remaining', v_new_stamps
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.refresh_business_stats()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.business_stats_daily;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.register_business(p_business_name text, p_slug text, p_country text DEFAULT 'CZ'::text, p_currency text DEFAULT 'CZK'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id     uuid;
  v_business_id uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM public.businesses WHERE owner_id = v_user_id) THEN
    RAISE EXCEPTION 'User already owns a business';
  END IF;

  INSERT INTO public.businesses (owner_id, name, slug, country_code, currency_code)
  VALUES (v_user_id, p_business_name, p_slug, p_country, p_currency)
  RETURNING id INTO v_business_id;

  PERFORM public.generate_business_aes_key(v_business_id);

  UPDATE public.profiles SET role = 'business_owner' WHERE id = v_user_id;

  RETURN v_business_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.summarize_anonymous_device_cards(p_device_id text)
 RETURNS TABLE(card_count integer, stamp_count integer)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    count(*)::integer AS card_count,
    coalesce(sum(current_stamps), 0)::integer AS stamp_count
  FROM public.customer_cards
  WHERE device_id = p_device_id
    AND is_anonymous = true;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_loyalty_event_refs()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.customer_cards WHERE id = NEW.card_id) THEN
    RAISE EXCEPTION 'card_id % does not exist in customer_cards', NEW.card_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.loyalty_programs WHERE id = NEW.program_id) THEN
    RAISE EXCEPTION 'program_id % does not exist in loyalty_programs', NEW.program_id;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_reward_redemption()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'redeemed' AND OLD.status != 'redeemed' THEN
    IF OLD.expires_at IS NOT NULL AND OLD.expires_at < now() THEN
      RAISE EXCEPTION 'Cannot redeem expired reward %', NEW.id;
    END IF;
    IF OLD.status != 'available' THEN
      RAISE EXCEPTION 'Reward % is not available for redemption (status: %)', NEW.id, OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
;


-- =============================================================================
-- SECTION 7: Indexes
-- =============================================================================

CREATE UNIQUE INDEX idx_account_devices_one_current ON public.account_devices USING btree (user_id) WHERE (is_current = true);
CREATE INDEX idx_account_devices_user_last_seen ON public.account_devices USING btree (user_id, last_seen_at DESC);
CREATE INDEX idx_business_api_keys_business_id ON public.business_api_keys USING btree (business_id);
CREATE INDEX idx_business_api_keys_key_prefix ON public.business_api_keys USING btree (key_prefix) WHERE (is_active = true);
CREATE INDEX idx_business_modifier_claims_business_modifier ON public.business_modifier_claims USING btree (business_id, modifier_code, created_at DESC);
CREATE UNIQUE INDEX idx_business_modifier_claims_customer ON public.business_modifier_claims USING btree (business_id, modifier_code, customer_id) WHERE (customer_id IS NOT NULL);
CREATE UNIQUE INDEX idx_business_modifier_claims_device ON public.business_modifier_claims USING btree (business_id, modifier_code, device_id) WHERE (device_id IS NOT NULL);
CREATE INDEX idx_business_webhooks_business_id ON public.business_webhooks USING btree (business_id);
CREATE INDEX idx_businesses_owner_covering ON public.businesses USING btree (owner_id) INCLUDE (id);
CREATE INDEX idx_businesses_owner_id ON public.businesses USING btree (owner_id);
CREATE INDEX idx_businesses_slug ON public.businesses USING btree (slug);
CREATE INDEX idx_businesses_stripe_customer_id ON public.businesses USING btree (stripe_customer_id) WHERE (stripe_customer_id IS NOT NULL);
CREATE INDEX idx_customer_cards_anonymous_expires ON public.customer_cards USING btree (anonymous_expires_at) WHERE ((is_anonymous = true) AND (anonymous_expires_at IS NOT NULL));
CREATE INDEX idx_customer_cards_customer_id ON public.customer_cards USING btree (customer_id) WHERE (customer_id IS NOT NULL);
CREATE INDEX idx_customer_cards_device_id ON public.customer_cards USING btree (device_id) WHERE (device_id IS NOT NULL);
CREATE INDEX idx_customer_cards_program_id ON public.customer_cards USING btree (program_id);
CREATE UNIQUE INDEX idx_customer_cards_unique_customer ON public.customer_cards USING btree (program_id, customer_id) WHERE (customer_id IS NOT NULL);
CREATE UNIQUE INDEX idx_customer_cards_unique_device ON public.customer_cards USING btree (program_id, device_id) WHERE ((device_id IS NOT NULL) AND (is_anonymous = true));
CREATE INDEX idx_loyalty_events_card_created ON public.loyalty_events USING btree (card_id, created_at DESC);
CREATE INDEX idx_loyalty_events_created_at ON public.loyalty_events USING btree (created_at DESC);
CREATE INDEX idx_loyalty_events_program_created_source ON public.loyalty_events USING btree (program_id, created_at DESC, source);
CREATE INDEX idx_loyalty_programs_active ON public.loyalty_programs USING btree (business_id) WHERE (is_active = true);
CREATE INDEX idx_loyalty_programs_business_id ON public.loyalty_programs USING btree (business_id);
CREATE INDEX idx_nfc_tags_business_id ON public.nfc_tags USING btree (business_id);
CREATE INDEX idx_nfc_tags_program_id ON public.nfc_tags USING btree (program_id);
CREATE INDEX idx_nfc_tags_tag_uid ON public.nfc_tags USING btree (tag_uid);
CREATE INDEX idx_profiles_admin ON public.profiles USING btree (id) WHERE (role = 'admin'::text);
CREATE INDEX profiles_full_name_trgm_idx ON public.profiles USING gin (full_name extensions.gin_trgm_ops) WHERE (full_name IS NOT NULL);
CREATE INDEX idx_qr_configs_program_id ON public.qr_configs USING btree (program_id);
CREATE INDEX idx_rate_limit_counters_window ON public.rate_limit_counters USING btree (window_start);
CREATE INDEX idx_rewards_card_id ON public.rewards USING btree (card_id);
CREATE INDEX idx_rewards_card_status ON public.rewards USING btree (card_id, status);
CREATE INDEX idx_rewards_expires_at ON public.rewards USING btree (expires_at) WHERE ((status = 'available'::text) AND (expires_at IS NOT NULL));
CREATE INDEX idx_rewards_program_id ON public.rewards USING btree (program_id);
CREATE INDEX idx_rewards_reward_code ON public.rewards USING btree (reward_code);
CREATE INDEX idx_rewards_status ON public.rewards USING btree (status) WHERE (status = 'available'::text);
CREATE INDEX idx_used_qr_tokens_business_id ON public.used_qr_tokens USING btree (business_id);
CREATE INDEX idx_used_qr_tokens_cleanup ON public.used_qr_tokens USING btree (used_at);
CREATE INDEX idx_widget_configs_program_id ON public.widget_configs USING btree (program_id);


-- =============================================================================
-- SECTION 8: Materialized View
-- =============================================================================

CREATE MATERIALIZED VIEW IF NOT EXISTS public.business_stats_daily AS
SELECT lp.business_id,
    (date_trunc('day'::text, le.created_at))::date AS stat_date,
    lp.id AS program_id,
    lp.reward AS program_name,
    lp.program_type,
    count(le.id) AS total_events,
    count(le.id) FILTER (WHERE (le.event_type = 'stamp'::text)) AS stamp_events,
    count(le.id) FILTER (WHERE (le.event_type = 'points_earn'::text)) AS points_earn_events,
    count(le.id) FILTER (WHERE (le.event_type = 'points_redeem'::text)) AS points_redeem_events,
    COALESCE(sum(le.value) FILTER (WHERE (le.event_type = 'stamp'::text)), (0)::numeric) AS total_stamps,
    COALESCE(sum(le.value) FILTER (WHERE (le.event_type = 'points_earn'::text)), (0)::numeric) AS total_points_earned,
    COALESCE(sum(le.value) FILTER (WHERE (le.event_type = 'points_redeem'::text)), (0)::numeric) AS total_points_redeemed,
    count(DISTINCT le.card_id) AS unique_cards,
    count(le.id) FILTER (WHERE (le.source = 'nfc'::text)) AS nfc_events,
    count(le.id) FILTER (WHERE (le.source = 'qr'::text)) AS qr_events,
    count(le.id) FILTER (WHERE (le.source = 'pos_api'::text)) AS pos_api_events,
    count(le.id) FILTER (WHERE (le.source = 'web_widget'::text)) AS widget_events,
    count(le.id) FILTER (WHERE (le.source = 'manual'::text)) AS manual_events
FROM (loyalty_events le
   JOIN loyalty_programs lp ON ((lp.id = le.program_id)))
GROUP BY lp.business_id, ((date_trunc('day'::text, le.created_at))::date), lp.id, lp.reward, lp.program_type
WITH NO DATA;


-- =============================================================================
-- SECTION 9: Triggers
-- =============================================================================

CREATE TRIGGER set_business_api_keys_updated_at BEFORE UPDATE ON public.business_api_keys FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_business_webhooks_updated_at BEFORE UPDATE ON public.business_webhooks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_businesses_updated_at BEFORE UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_customer_cards_updated_at BEFORE UPDATE ON public.customer_cards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_loyalty_programs_updated_at BEFORE UPDATE ON public.loyalty_programs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_nfc_tags_updated_at BEFORE UPDATE ON public.nfc_tags FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_qr_configs_updated_at BEFORE UPDATE ON public.qr_configs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_rewards_updated_at BEFORE UPDATE ON public.rewards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_validate_reward_redemption BEFORE UPDATE ON public.rewards FOR EACH ROW EXECUTE FUNCTION public.validate_reward_redemption();
CREATE TRIGGER set_widget_configs_updated_at BEFORE UPDATE ON public.widget_configs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- Auth schema trigger (profile auto-creation)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- =============================================================================
-- SECTION 10: RLS Enablement
-- =============================================================================

ALTER TABLE public.account_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_modifier_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nfc_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.widget_configs ENABLE ROW LEVEL SECURITY;

-- Also enable on all 37 partitions (RLS does not inherit in PostgreSQL)
DO $$
DECLARE
  partition_name text;
BEGIN
  FOR partition_name IN
    SELECT c.relname FROM pg_class c
    JOIN pg_namespace n ON c.relnamespace = n.oid
    JOIN pg_inherits i ON c.oid = i.inhrelid
    JOIN pg_class p ON i.inhparent = p.oid
    WHERE n.nspname = 'public' AND p.relname = 'loyalty_events'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', partition_name);
  END LOOP;
END $$;


-- =============================================================================
-- SECTION 11: Policies on main public tables
-- =============================================================================

CREATE POLICY "Business owners can manage API keys" ON public.business_api_keys AS PERMISSIVE FOR ALL TO public USING ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Business owners can manage webhooks" ON public.business_webhooks AS PERMISSIVE FOR ALL TO public USING ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Admins can delete businesses" ON public.businesses AS PERMISSIVE FOR DELETE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can update all businesses" ON public.businesses AS PERMISSIVE FOR UPDATE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can view all businesses" ON public.businesses AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Anyone can view businesses with active programs" ON public.businesses AS PERMISSIVE FOR SELECT TO public USING (business_has_active_program(id));

CREATE POLICY "Business owners can delete own businesses" ON public.businesses AS PERMISSIVE FOR DELETE TO public USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Business owners can update own businesses" ON public.businesses AS PERMISSIVE FOR UPDATE TO public USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Business owners can view own businesses" ON public.businesses AS PERMISSIVE FOR SELECT TO public USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Admins can view all cards" ON public.customer_cards AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Business owners can view program cards" ON public.customer_cards AS PERMISSIVE FOR SELECT TO public USING ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Customers can view own cards" ON public.customer_cards AS PERMISSIVE FOR SELECT TO public USING ((customer_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Admins can view all events" ON public.loyalty_events AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Anonymous can view own events" ON public.loyalty_events AS PERMISSIVE FOR SELECT TO public USING ((card_id IN ( SELECT customer_cards.id FROM customer_cards WHERE ((customer_cards.device_id IS NOT NULL) AND (customer_cards.is_anonymous = true)))));

CREATE POLICY "Business owners can view program events" ON public.loyalty_events AS PERMISSIVE FOR SELECT TO public USING ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Customers can view own events" ON public.loyalty_events AS PERMISSIVE FOR SELECT TO public USING ((card_id IN ( SELECT customer_cards.id FROM customer_cards WHERE (customer_cards.customer_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Service role can insert events" ON public.loyalty_events AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Admins can delete programs" ON public.loyalty_programs AS PERMISSIVE FOR DELETE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can update all programs" ON public.loyalty_programs AS PERMISSIVE FOR UPDATE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can view all programs" ON public.loyalty_programs AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Anyone can view active programs" ON public.loyalty_programs AS PERMISSIVE FOR SELECT TO public USING (((is_active = true) OR (business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Business owners can delete programs" ON public.loyalty_programs AS PERMISSIVE FOR DELETE TO public USING ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Business owners can insert programs" ON public.loyalty_programs AS PERMISSIVE FOR INSERT TO public WITH CHECK ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Business owners can update programs" ON public.loyalty_programs AS PERMISSIVE FOR UPDATE TO public USING ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Business owners can manage NFC tags" ON public.nfc_tags AS PERMISSIVE FOR ALL TO public USING ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((business_id IN ( SELECT businesses.id FROM businesses WHERE (businesses.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Admins can update all profiles" ON public.profiles AS PERMISSIVE FOR UPDATE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can view all profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Users can update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO public USING ((( SELECT auth.uid() AS uid) = id)) WITH CHECK ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "Users can view own profile" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING ((( SELECT auth.uid() AS uid) = id));

CREATE POLICY "Business owners can manage QR configs" ON public.qr_configs AS PERMISSIVE FOR ALL TO public USING ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Admins can update all rewards" ON public.rewards AS PERMISSIVE FOR UPDATE TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Admins can view all rewards" ON public.rewards AS PERMISSIVE FOR SELECT TO public USING (((auth.uid() IS NOT NULL) AND is_admin()));

CREATE POLICY "Business owners can view program rewards" ON public.rewards AS PERMISSIVE FOR SELECT TO public USING ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Customers can view own rewards" ON public.rewards AS PERMISSIVE FOR SELECT TO public USING ((card_id IN ( SELECT customer_cards.id FROM customer_cards WHERE (customer_cards.customer_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "Business owners can manage widget configs" ON public.widget_configs AS PERMISSIVE FOR ALL TO public USING ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((program_id IN ( SELECT lp.id FROM (loyalty_programs lp JOIN businesses b ON ((b.id = lp.business_id))) WHERE (b.owner_id = ( SELECT auth.uid() AS uid)))));


-- =============================================================================
-- SECTION 12: Apply policies to all 37 partitions
-- =============================================================================

DO $$
DECLARE
  partition_name text;
BEGIN
  FOR partition_name IN
    SELECT c.relname FROM pg_class c
    JOIN pg_namespace n ON c.relnamespace = n.oid
    JOIN pg_inherits i ON c.oid = i.inhrelid
    JOIN pg_class p ON i.inhparent = p.oid
    WHERE n.nspname = 'public' AND p.relname = 'loyalty_events'
  LOOP
    PERFORM public.apply_loyalty_events_partition_policies('public', partition_name);
  END LOOP;
END $$;


-- =============================================================================
-- SECTION 13: FK Constraints (last, after functions exist)
-- =============================================================================

ALTER TABLE public.account_devices ADD CONSTRAINT account_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.business_api_keys ADD CONSTRAINT business_api_keys_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.business_modifier_claims ADD CONSTRAINT business_modifier_claims_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.business_modifier_claims ADD CONSTRAINT business_modifier_claims_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.business_webhooks ADD CONSTRAINT business_webhooks_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.businesses ADD CONSTRAINT businesses_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.customer_cards ADD CONSTRAINT customer_cards_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.customer_cards ADD CONSTRAINT customer_cards_program_id_fkey FOREIGN KEY (program_id) REFERENCES loyalty_programs(id) ON DELETE CASCADE;
ALTER TABLE public.loyalty_programs ADD CONSTRAINT loyalty_programs_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.nfc_tags ADD CONSTRAINT nfc_tags_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.nfc_tags ADD CONSTRAINT nfc_tags_program_id_fkey FOREIGN KEY (program_id) REFERENCES loyalty_programs(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.qr_configs ADD CONSTRAINT qr_configs_program_id_fkey FOREIGN KEY (program_id) REFERENCES loyalty_programs(id) ON DELETE CASCADE;
ALTER TABLE public.rewards ADD CONSTRAINT rewards_card_id_fkey FOREIGN KEY (card_id) REFERENCES customer_cards(id) ON DELETE CASCADE;
ALTER TABLE public.rewards ADD CONSTRAINT rewards_program_id_fkey FOREIGN KEY (program_id) REFERENCES loyalty_programs(id) ON DELETE CASCADE;
ALTER TABLE public.used_qr_tokens ADD CONSTRAINT used_qr_tokens_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
ALTER TABLE public.widget_configs ADD CONSTRAINT widget_configs_program_id_fkey FOREIGN KEY (program_id) REFERENCES loyalty_programs(id) ON DELETE CASCADE;


-- =============================================================================
-- SECTION 14: Realtime Publication
-- =============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.loyalty_events;


-- =============================================================================
-- SECTION 15: Grants
-- =============================================================================

-- Public tables (anon, authenticated, service_role)
GRANT ALL ON public.business_api_keys TO anon, authenticated, service_role;
GRANT ALL ON public.business_webhooks TO anon, authenticated, service_role;
GRANT ALL ON public.businesses TO anon, authenticated, service_role;
GRANT ALL ON public.customer_cards TO anon, authenticated, service_role;
GRANT ALL ON public.loyalty_events TO anon, authenticated, service_role;
GRANT ALL ON public.loyalty_programs TO anon, authenticated, service_role;
GRANT ALL ON public.nfc_tags TO anon, authenticated, service_role;
GRANT ALL ON public.profiles TO anon, authenticated, service_role;
GRANT ALL ON public.qr_configs TO anon, authenticated, service_role;
GRANT ALL ON public.rewards TO anon, authenticated, service_role;
GRANT ALL ON public.widget_configs TO anon, authenticated, service_role;

-- Service-role-only tables
GRANT ALL ON public.account_devices TO service_role;
GRANT ALL ON public.business_modifier_claims TO service_role;
GRANT ALL ON public.rate_limit_counters TO service_role;
GRANT ALL ON public.used_qr_tokens TO service_role;

-- Functions
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;
