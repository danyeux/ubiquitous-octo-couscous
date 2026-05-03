-- =============================================================================
-- 031: Optimize activity customer search
-- Supports fast partial-name search for get_paginated_activity.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS profiles_full_name_trgm_idx
ON public.profiles
USING gin (full_name gin_trgm_ops)
WHERE full_name IS NOT NULL;
