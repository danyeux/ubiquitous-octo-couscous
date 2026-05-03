-- =============================================================================
-- Drop old 5-param overload of process_collection_event
-- The 8-param version (p_customer_id, p_device_id DEFAULT NULL) supersedes it
-- and already has the stamp-preservation fix. The old overload still had the
-- stamp subtraction bug (v_new_stamps := v_new_stamps - v_program.stamp_target).
-- =============================================================================

DROP FUNCTION IF EXISTS public.process_collection_event(
  p_program_id uuid,
  p_card_id uuid,
  p_event_type text,
  p_source text,
  p_value numeric,
  p_metadata jsonb
);