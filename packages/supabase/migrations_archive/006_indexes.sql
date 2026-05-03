-- =============================================================================
-- 006: Indexes
-- Performance indexes on foreign keys and frequently queried columns
-- =============================================================================

-- businesses
CREATE INDEX IF NOT EXISTS idx_businesses_owner_id ON public.businesses(owner_id);
CREATE INDEX IF NOT EXISTS idx_businesses_slug ON public.businesses(slug);
CREATE INDEX IF NOT EXISTS idx_businesses_stripe_customer_id ON public.businesses(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

-- loyalty_programs
CREATE INDEX IF NOT EXISTS idx_loyalty_programs_business_id ON public.loyalty_programs(business_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_programs_active ON public.loyalty_programs(business_id) WHERE is_active = true;

-- customer_cards
CREATE INDEX IF NOT EXISTS idx_customer_cards_program_id ON public.customer_cards(program_id);
CREATE INDEX IF NOT EXISTS idx_customer_cards_customer_id ON public.customer_cards(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customer_cards_device_id ON public.customer_cards(device_id) WHERE device_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customer_cards_anonymous_expires ON public.customer_cards(anonymous_expires_at) WHERE is_anonymous = true AND anonymous_expires_at IS NOT NULL;

-- loyalty_events (partitioned -- indexes are created on each partition automatically,
-- but we define them on the parent for clarity)
CREATE INDEX IF NOT EXISTS idx_loyalty_events_card_id ON public.loyalty_events(card_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_events_program_id ON public.loyalty_events(program_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_events_created_at ON public.loyalty_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_events_source ON public.loyalty_events(source);

-- rewards
CREATE INDEX IF NOT EXISTS idx_rewards_card_id ON public.rewards(card_id);
CREATE INDEX IF NOT EXISTS idx_rewards_program_id ON public.rewards(program_id);
CREATE INDEX IF NOT EXISTS idx_rewards_status ON public.rewards(status) WHERE status = 'available';
CREATE INDEX IF NOT EXISTS idx_rewards_expires_at ON public.rewards(expires_at) WHERE status = 'available' AND expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rewards_reward_code ON public.rewards(reward_code);

-- nfc_tags
CREATE INDEX IF NOT EXISTS idx_nfc_tags_business_id ON public.nfc_tags(business_id);
CREATE INDEX IF NOT EXISTS idx_nfc_tags_program_id ON public.nfc_tags(program_id);
CREATE INDEX IF NOT EXISTS idx_nfc_tags_tag_uid ON public.nfc_tags(tag_uid);

-- qr_configs
CREATE INDEX IF NOT EXISTS idx_qr_configs_program_id ON public.qr_configs(program_id);

-- widget_configs
CREATE INDEX IF NOT EXISTS idx_widget_configs_program_id ON public.widget_configs(program_id);

-- business_api_keys
CREATE INDEX IF NOT EXISTS idx_business_api_keys_business_id ON public.business_api_keys(business_id);
CREATE INDEX IF NOT EXISTS idx_business_api_keys_key_prefix ON public.business_api_keys(key_prefix) WHERE is_active = true;

-- business_webhooks
CREATE INDEX IF NOT EXISTS idx_business_webhooks_business_id ON public.business_webhooks(business_id);

-- rate_limit_counters
CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window ON public.rate_limit_counters(window_start);
