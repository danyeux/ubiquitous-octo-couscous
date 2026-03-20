-- =============================================================================
-- 002: Initial Schema
-- Core tables for the BonusCard loyalty platform
-- =============================================================================

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text NOT NULL,
  full_name   text,
  avatar_url  text,
  locale      text NOT NULL DEFAULT 'en',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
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
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- businesses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.businesses (
  id                      uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id                uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name                    text NOT NULL,
  slug                    text NOT NULL UNIQUE,
  description             text,
  logo_url                text,
  country_code            text NOT NULL DEFAULT 'US',
  currency_code           text NOT NULL DEFAULT 'USD',
  subscription_tier       text NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'starter', 'pro')),
  stripe_customer_id      text,
  stripe_subscription_id  text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- loyalty_programs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loyalty_programs (
  id                  uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id         uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name                text NOT NULL,
  description         text,
  program_type        text NOT NULL CHECK (program_type IN ('stamps', 'points')),
  collection_methods  text[] NOT NULL DEFAULT '{}',
  stamp_target        int,
  point_ratio         numeric,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.loyalty_programs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- customer_cards
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_cards (
  id                    uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id            uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  customer_id           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  device_id             text,
  current_stamps        int NOT NULL DEFAULT 0,
  current_points        numeric NOT NULL DEFAULT 0,
  is_anonymous          boolean NOT NULL DEFAULT true,
  anonymous_expires_at  timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_cards ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- loyalty_events (will be partitioned in 003)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loyalty_events (
  id          uuid NOT NULL DEFAULT uuid_generate_v4(),
  card_id     uuid NOT NULL REFERENCES public.customer_cards(id) ON DELETE CASCADE,
  program_id  uuid NOT NULL,
  event_type  text NOT NULL,
  source      text NOT NULL CHECK (source IN ('nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'merge')),
  value       int NOT NULL DEFAULT 1,
  metadata    jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.loyalty_events ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- rewards
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rewards (
  id            uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  card_id       uuid NOT NULL REFERENCES public.customer_cards(id) ON DELETE CASCADE,
  program_id    uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  reward_type   text NOT NULL,
  reward_code   text NOT NULL UNIQUE,
  status        text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'redeemed', 'expired')),
  redeemed_at   timestamptz,
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- nfc_tags
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.nfc_tags (
  id            uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  program_id    uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  tag_uid       text NOT NULL UNIQUE,
  aes_key_ref   text,
  counter       int NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.nfc_tags ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- qr_configs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.qr_configs (
  id                          uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id                  uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  secret_key                  text NOT NULL,
  rotation_interval_seconds   int NOT NULL DEFAULT 30,
  is_active                   boolean NOT NULL DEFAULT true,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.qr_configs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- widget_configs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.widget_configs (
  id                uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id        uuid NOT NULL REFERENCES public.loyalty_programs(id) ON DELETE CASCADE,
  allowed_origins   text[] NOT NULL DEFAULT '{}',
  theme             jsonb NOT NULL DEFAULT '{}',
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.widget_configs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- business_api_keys
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_api_keys (
  id            uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  key_hash      text NOT NULL,
  key_prefix    text NOT NULL,
  name          text NOT NULL,
  scopes        text[] NOT NULL DEFAULT '{}',
  is_active     boolean NOT NULL DEFAULT true,
  last_used_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.business_api_keys ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- business_webhooks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_webhooks (
  id            uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  url           text NOT NULL,
  events        text[] NOT NULL DEFAULT '{}',
  secret        text NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.business_webhooks ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- rate_limit_counters
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limit_counters (
  key           text PRIMARY KEY,
  count         int NOT NULL DEFAULT 0,
  window_start  timestamptz NOT NULL DEFAULT now()
);

-- No RLS needed: only accessed by service role from edge functions

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Apply updated_at triggers
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'businesses', 'loyalty_programs', 'customer_cards',
    'rewards', 'nfc_tags', 'qr_configs', 'widget_configs',
    'business_api_keys', 'business_webhooks'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER set_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      tbl, tbl
    );
  END LOOP;
END;
$$;
