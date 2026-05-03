-- =============================================================================
-- 20260328134716: Data Integrity, Security, Vault, QR, Rate Limit, and NFC fixes
-- Consolidates repo-only migrations 009..014 into the live integrity_fixes slot.
-- This keeps fresh environments aligned with the schema already present in prod.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- #7: Add trigger-based FK validation for loyalty_events
-- (Partitioned tables cannot have standard FK constraints)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_loyalty_event_refs()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.customer_cards WHERE id = NEW.card_id) THEN
    RAISE EXCEPTION 'card_id % does not exist in customer_cards', NEW.card_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.loyalty_programs WHERE id = NEW.program_id) THEN
    RAISE EXCEPTION 'program_id % does not exist in loyalty_programs', NEW.program_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_loyalty_event_refs ON public.loyalty_events;
CREATE TRIGGER trg_validate_loyalty_event_refs
  BEFORE INSERT ON public.loyalty_events
  FOR EACH ROW EXECUTE FUNCTION public.validate_loyalty_event_refs();

-- ---------------------------------------------------------------------------
-- #8: Unique constraints on customer_cards to prevent duplicates
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_cards_unique_customer
  ON public.customer_cards (program_id, customer_id)
  WHERE customer_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_cards_unique_device
  ON public.customer_cards (program_id, device_id)
  WHERE device_id IS NOT NULL AND is_anonymous = true;

-- ---------------------------------------------------------------------------
-- #10: Schedule materialized view refresh and partition creation via pg_cron
-- (Requires pg_cron extension — enabled in Supabase Pro plans)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Refresh business stats every hour
    PERFORM cron.schedule(
      'refresh-business-stats',
      '0 * * * *',
      'SELECT public.refresh_business_stats()'
    );

    -- Create future partitions monthly (1st of each month at 00:05)
    PERFORM cron.schedule(
      'create-loyalty-partitions',
      '5 0 1 * *',
      'SELECT public.create_loyalty_events_partition()'
    );

    -- Clean up expired anonymous cards daily at 03:00
    PERFORM cron.schedule(
      'cleanup-expired-anonymous-cards',
      '0 3 * * *',
      $$DELETE FROM public.customer_cards
        WHERE is_anonymous = true
          AND anonymous_expires_at IS NOT NULL
          AND anonymous_expires_at < now()$$
    );
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- #15: Prevent redemption of expired rewards via trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_reward_redemption()
RETURNS trigger
LANGUAGE plpgsql
AS $$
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
$$;

DROP TRIGGER IF EXISTS trg_validate_reward_redemption ON public.rewards;
CREATE TRIGGER trg_validate_reward_redemption
  BEFORE UPDATE ON public.rewards
  FOR EACH ROW EXECUTE FUNCTION public.validate_reward_redemption();

-- ---------------------------------------------------------------------------
-- #21: Composite index for common event queries
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_loyalty_events_program_created_source
  ON public.loyalty_events (program_id, created_at DESC, source);

-- ---------------------------------------------------------------------------
-- #33: Locale validation constraint
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_locale CHECK (locale IN ('cs', 'en'));

-- ---------------------------------------------------------------------------
-- Folded in from former 010_security_and_integrity.sql
-- ---------------------------------------------------------------------------

-- profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- businesses
DROP POLICY IF EXISTS "Business owners can view own businesses" ON public.businesses;
CREATE POLICY "Business owners can view own businesses"
  ON public.businesses FOR SELECT
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Business owners can update own businesses" ON public.businesses;
CREATE POLICY "Business owners can update own businesses"
  ON public.businesses FOR UPDATE
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Business owners can delete own businesses" ON public.businesses;
CREATE POLICY "Business owners can delete own businesses"
  ON public.businesses FOR DELETE
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Business owners can insert businesses" ON public.businesses;

-- loyalty_programs
DROP POLICY IF EXISTS "Anyone can view active programs" ON public.loyalty_programs;
CREATE POLICY "Anyone can view active programs"
  ON public.loyalty_programs FOR SELECT
  USING (
    is_active = true
    OR business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Business owners can insert programs" ON public.loyalty_programs;
CREATE POLICY "Business owners can insert programs"
  ON public.loyalty_programs FOR INSERT
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Business owners can update programs" ON public.loyalty_programs;
CREATE POLICY "Business owners can update programs"
  ON public.loyalty_programs FOR UPDATE
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "Business owners can delete programs" ON public.loyalty_programs;
CREATE POLICY "Business owners can delete programs"
  ON public.loyalty_programs FOR DELETE
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

-- customer_cards
DROP POLICY IF EXISTS "Customers can view own cards" ON public.customer_cards;
CREATE POLICY "Customers can view own cards"
  ON public.customer_cards FOR SELECT
  USING (customer_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Business owners can view program cards" ON public.customer_cards;
CREATE POLICY "Business owners can view program cards"
  ON public.customer_cards FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  );

-- loyalty_events
DROP POLICY IF EXISTS "Customers can view own events" ON public.loyalty_events;
CREATE POLICY "Customers can view own events"
  ON public.loyalty_events FOR SELECT
  USING (
    card_id IN (SELECT id FROM public.customer_cards WHERE customer_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Business owners can view program events" ON public.loyalty_events;
CREATE POLICY "Business owners can view program events"
  ON public.loyalty_events FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  );

-- rewards
DROP POLICY IF EXISTS "Customers can view own rewards" ON public.rewards;
CREATE POLICY "Customers can view own rewards"
  ON public.rewards FOR SELECT
  USING (
    card_id IN (SELECT id FROM public.customer_cards WHERE customer_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Business owners can view program rewards" ON public.rewards;
CREATE POLICY "Business owners can view program rewards"
  ON public.rewards FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  );

-- nfc_tags
DROP POLICY IF EXISTS "Business owners can manage NFC tags" ON public.nfc_tags;
CREATE POLICY "Business owners can manage NFC tags"
  ON public.nfc_tags FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

-- qr_configs
DROP POLICY IF EXISTS "Business owners can manage QR configs" ON public.qr_configs;
CREATE POLICY "Business owners can manage QR configs"
  ON public.qr_configs FOR ALL
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  );

-- widget_configs
DROP POLICY IF EXISTS "Business owners can manage widget configs" ON public.widget_configs;
CREATE POLICY "Business owners can manage widget configs"
  ON public.widget_configs FOR ALL
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = (SELECT auth.uid())
    )
  );

-- business_api_keys
DROP POLICY IF EXISTS "Business owners can manage API keys" ON public.business_api_keys;
CREATE POLICY "Business owners can manage API keys"
  ON public.business_api_keys FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

-- business_webhooks
DROP POLICY IF EXISTS "Business owners can manage webhooks" ON public.business_webhooks;
CREATE POLICY "Business owners can manage webhooks"
  ON public.business_webhooks FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid())));

ALTER TABLE public.qr_configs RENAME COLUMN secret_key TO secret_key_ref;
COMMENT ON COLUMN public.qr_configs.secret_key_ref IS 'Vault secret reference ID, not plaintext TOTP key';

ALTER TABLE public.business_webhooks RENAME COLUMN secret TO secret_ref;
COMMENT ON COLUMN public.business_webhooks.secret_ref IS 'Vault secret reference ID, not plaintext signing secret';

REVOKE ALL ON public.rate_limit_counters FROM anon, authenticated;
REVOKE ALL ON public.business_stats_daily FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_loyalty_event_refs()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.customer_cards WHERE id = NEW.card_id) THEN
    RAISE EXCEPTION 'card_id % does not exist in customer_cards', NEW.card_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.loyalty_programs WHERE id = NEW.program_id) THEN
    RAISE EXCEPTION 'program_id % does not exist in loyalty_programs', NEW.program_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_reward_redemption()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.process_collection_event(
  p_program_id   uuid,
  p_card_id      uuid,
  p_event_type   text,
  p_source       text,
  p_value        numeric DEFAULT 1,
  p_metadata     jsonb DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program       public.loyalty_programs%ROWTYPE;
  v_card          public.customer_cards%ROWTYPE;
  v_event_id      uuid;
  v_reward_granted boolean := false;
  v_reward_code   text;
  v_new_stamps    int;
  v_new_points    numeric;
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

  INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
  VALUES (p_card_id, p_program_id, p_event_type, p_source, p_value, p_metadata)
  RETURNING id INTO v_event_id;

  IF v_program.program_type = 'stamps' THEN
    v_new_stamps := v_card.current_stamps + p_value;

    IF v_program.stamp_target IS NOT NULL AND v_new_stamps >= v_program.stamp_target THEN
      v_reward_granted := true;
      v_reward_code := 'RWD-' || substring(gen_random_uuid()::text, 1, 8);
      v_new_stamps := v_new_stamps - v_program.stamp_target;

      INSERT INTO public.rewards (card_id, program_id, reward_type, reward_code, status, expires_at)
      VALUES (p_card_id, p_program_id, 'stamp_completion', v_reward_code, 'available', now() + interval '30 days');
    END IF;

    UPDATE public.customer_cards
    SET current_stamps = v_new_stamps, updated_at = now()
    WHERE id = p_card_id;

    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'stamps_collected', v_new_stamps,
      'reward_granted', v_reward_granted,
      'reward_code', v_reward_code
    );

  ELSIF v_program.program_type = 'points' THEN
    v_new_points := v_card.current_points + p_value;

    UPDATE public.customer_cards
    SET current_points = v_new_points, updated_at = now()
    WHERE id = p_card_id;

    RETURN jsonb_build_object(
      'success', true,
      'event_id', v_event_id,
      'card_id', p_card_id,
      'points_balance', v_new_points,
      'reward_granted', false
    );
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Unknown program type');
  END IF;
END;
$$;

DO $$
DECLARE
  child_table regclass;
BEGIN
  FOR child_table IN
    SELECT inhrelid::regclass
    FROM pg_inherits
    WHERE inhparent = 'public.loyalty_events'::regclass
  LOOP
    EXECUTE format('ALTER TABLE %s ALTER COLUMN value TYPE numeric USING value::numeric', child_table);
  END LOOP;

  ALTER TABLE public.loyalty_events ALTER COLUMN value TYPE numeric USING value::numeric;
END;
$$;

CREATE OR REPLACE FUNCTION public.merge_anonymous_cards(
  p_customer_id  uuid,
  p_device_id    text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_anon_card     public.customer_cards%ROWTYPE;
  v_existing_card public.customer_cards%ROWTYPE;
  v_merged_count  int := 0;
BEGIN
  FOR v_anon_card IN
    SELECT * FROM public.customer_cards
    WHERE device_id = p_device_id
      AND is_anonymous = true
    FOR UPDATE
  LOOP
    SELECT * INTO v_existing_card
    FROM public.customer_cards
    WHERE customer_id = p_customer_id
      AND program_id = v_anon_card.program_id
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.customer_cards
      SET
        current_stamps = v_existing_card.current_stamps + v_anon_card.current_stamps,
        current_points = v_existing_card.current_points + v_anon_card.current_points,
        updated_at = now()
      WHERE id = v_existing_card.id;

      INSERT INTO public.loyalty_events (card_id, program_id, event_type, source, value, metadata)
      VALUES (
        v_existing_card.id,
        v_anon_card.program_id,
        'merge',
        'merge',
        v_anon_card.current_stamps::numeric + v_anon_card.current_points,
        jsonb_build_object('merged_from_card', v_anon_card.id, 'device_id', p_device_id)
      );

      UPDATE public.rewards
      SET card_id = v_existing_card.id
      WHERE card_id = v_anon_card.id;

      DELETE FROM public.customer_cards WHERE id = v_anon_card.id;
    ELSE
      UPDATE public.customer_cards
      SET
        customer_id = p_customer_id,
        is_anonymous = false,
        device_id = NULL,
        anonymous_expires_at = NULL,
        updated_at = now()
      WHERE id = v_anon_card.id;
    END IF;

    v_merged_count := v_merged_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'merged_count', v_merged_count,
    'customer_id', p_customer_id
  );
END;
$$;

ALTER TABLE public.customer_cards
  ADD CONSTRAINT chk_card_identity CHECK (
    (is_anonymous = true AND customer_id IS NULL)
    OR (is_anonymous = false AND customer_id IS NOT NULL)
  );

ALTER TABLE public.loyalty_programs
  ADD CONSTRAINT chk_stamp_target_positive CHECK (stamp_target IS NULL OR stamp_target > 0);

ALTER TABLE public.loyalty_programs
  ADD CONSTRAINT chk_point_ratio_positive CHECK (point_ratio IS NULL OR point_ratio > 0);

ALTER TABLE public.business_api_keys
  ADD CONSTRAINT uq_business_api_keys_hash UNIQUE (key_hash);

CREATE INDEX IF NOT EXISTS idx_loyalty_events_card_created
  ON public.loyalty_events (card_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rewards_card_status
  ON public.rewards (card_id, status);

CREATE INDEX IF NOT EXISTS idx_profiles_admin
  ON public.profiles (id) WHERE role = 'admin';

CREATE INDEX IF NOT EXISTS idx_businesses_owner_covering
  ON public.businesses (owner_id) INCLUDE (id);

-- ---------------------------------------------------------------------------
-- Folded in from former 011_vault_key_lifecycle.sql
-- ---------------------------------------------------------------------------

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS vault_secret_id uuid;

COMMENT ON COLUMN public.businesses.vault_secret_id
  IS 'Reference to AES-128 key in Vault - used for NFC CMAC verification and QR HMAC token generation';

CREATE OR REPLACE FUNCTION public.generate_business_aes_key(p_business_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key_hex     text;
  v_secret_id   uuid;
BEGIN
  v_key_hex := encode(gen_random_bytes(16), 'hex');

  INSERT INTO vault.secrets (secret, name, description)
  VALUES (
    v_key_hex,
    'business_aes_' || p_business_id::text,
    'AES-128 key for business ' || p_business_id::text || ' (NFC CMAC + QR HMAC)'
  )
  RETURNING id INTO v_secret_id;

  UPDATE public.businesses
  SET vault_secret_id = v_secret_id, updated_at = now()
  WHERE id = p_business_id;

  RETURN v_secret_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.register_business(
  p_business_name text,
  p_slug          text,
  p_country       text DEFAULT 'CZ',
  p_currency      text DEFAULT 'CZK'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

DO $$
DECLARE
  v_biz RECORD;
BEGIN
  FOR v_biz IN
    SELECT id FROM public.businesses WHERE vault_secret_id IS NULL
  LOOP
    PERFORM public.generate_business_aes_key(v_biz.id);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_business_aes_key(p_business_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE EXECUTE ON FUNCTION public.get_business_aes_key(uuid) FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Folded in from former 012_used_qr_tokens.sql
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.used_qr_tokens (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token         text NOT NULL,
  business_id   uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  used_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.used_qr_tokens
  ADD CONSTRAINT uq_qr_token_business UNIQUE (token, business_id);

CREATE INDEX IF NOT EXISTS idx_used_qr_tokens_cleanup
  ON public.used_qr_tokens (used_at);

REVOKE ALL ON public.used_qr_tokens FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.cleanup_expired_qr_tokens()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.used_qr_tokens
  WHERE used_at < now() - interval '24 hours';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_qr_tokens() FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Folded in from former 013_rate_limit_function.sql
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key            text,
  p_max_requests   int,
  p_window_seconds int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count   int;
  v_allowed boolean;
BEGIN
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
$$;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, int, int) FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Folded in from former 014_atomic_nfc_counter.sql
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.atomic_nfc_counter_update(
  p_tag_uid      text,
  p_new_counter  int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE EXECUTE ON FUNCTION public.atomic_nfc_counter_update(text, int) FROM anon, authenticated;
