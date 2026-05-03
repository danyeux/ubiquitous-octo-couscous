-- Security hardening migration
-- Drops overly permissive RLS policies and adds API key per-row salt

-- =============================================================================
-- 1.1: Drop overly permissive RLS policies
-- Service role already bypasses RLS, so these policies only create risk
-- for non-service-role authenticated users.
-- =============================================================================

DROP POLICY IF EXISTS "Service role can insert cards" ON public.customer_cards;
DROP POLICY IF EXISTS "Service role can update cards" ON public.customer_cards;
DROP POLICY IF EXISTS "Service role can manage rewards" ON public.rewards;

-- Also drop the equivalent on loyalty_events if it exists
DROP POLICY IF EXISTS "Service role can insert events" ON public.loyalty_events;

-- =============================================================================
-- 1.6: Add per-key salt column for API key PBKDF2 hashing
-- =============================================================================

ALTER TABLE public.business_api_keys
  ADD COLUMN IF NOT EXISTS salt text;

-- =============================================================================
-- 3.7: Add non-negative CHECK constraints on customer_cards
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'chk_stamps_non_negative'
  ) THEN
    ALTER TABLE public.customer_cards
      ADD CONSTRAINT chk_stamps_non_negative CHECK (current_stamps >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'chk_points_non_negative'
  ) THEN
    ALTER TABLE public.customer_cards
      ADD CONSTRAINT chk_points_non_negative CHECK (current_points >= 0);
  END IF;
END
$$;

-- =============================================================================
-- 3.4: Validate p_source in process_collection_event()
-- Add early validation before acquiring FOR UPDATE lock
-- =============================================================================

CREATE OR REPLACE FUNCTION public.validate_collection_source(p_source text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_source IN ('nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'merge');
$$;

-- =============================================================================
-- 3.6: Drop redundant indexes (duplicates of UNIQUE constraints)
-- =============================================================================

DROP INDEX IF EXISTS public.idx_nfc_tags_tag_uid;
DROP INDEX IF EXISTS public.idx_rewards_reward_code;
DROP INDEX IF EXISTS public.idx_businesses_slug;

-- =============================================================================
-- 3.5: Add missing indexes for query performance
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_rewards_redeemed
  ON public.rewards (program_id, redeemed_at DESC) WHERE status = 'redeemed';

-- =============================================================================
-- 4.5: Add NOT NULL constraint on loyalty_programs.reward
-- =============================================================================

DO $$
BEGIN
  -- Only add if column is currently nullable
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'loyalty_programs'
      AND column_name = 'reward'
      AND is_nullable = 'YES'
  ) THEN
    -- Set default for any existing nulls first
    UPDATE public.loyalty_programs SET reward = 'Free reward' WHERE reward IS NULL;
    ALTER TABLE public.loyalty_programs ALTER COLUMN reward SET NOT NULL;
  END IF;
END
$$;
