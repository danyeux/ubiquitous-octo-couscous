-- =============================================================================
-- 032: Remove obsolete get_paginated_activity overloads
-- Prevent ambiguous RPC resolution now that the 8-argument version is canonical.
-- =============================================================================

DROP FUNCTION IF EXISTS public.get_paginated_activity(uuid, integer, integer, text, text, text, timestamptz);
DROP FUNCTION IF EXISTS public.get_paginated_activity(uuid, integer, integer, text, text, timestamptz);
