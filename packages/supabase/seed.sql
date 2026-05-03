-- =============================================================================
-- Seed data for local development
-- =============================================================================

-- Insert demo users into auth.users (Supabase auth schema)
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, aud, role)
VALUES
  ('a1b2c3d4-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'owner@demo-bakery.com', crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Alice Baker"}', 'authenticated', 'authenticated'),
  ('a1b2c3d4-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'customer1@example.com', crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Bob Customer"}', 'authenticated', 'authenticated'),
  ('a1b2c3d4-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'customer2@example.com', crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Carol Shopper"}', 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- Profiles (created by trigger in production, seeded manually here)
INSERT INTO public.profiles (id, email, full_name, locale)
VALUES
  ('a1b2c3d4-0000-0000-0000-000000000001', 'owner@demo-bakery.com', 'Alice Baker', 'en'),
  ('a1b2c3d4-0000-0000-0000-000000000002', 'customer1@example.com', 'Bob Customer', 'en'),
  ('a1b2c3d4-0000-0000-0000-000000000003', 'customer2@example.com', 'Carol Shopper', 'en')
ON CONFLICT (id) DO NOTHING;

-- Demo business
INSERT INTO public.businesses (id, owner_id, name, slug, description, country_code, currency_code, subscription_tier)
VALUES
  ('b1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000001', 'Demo Bakery', 'demo-bakery', 'A cozy neighborhood bakery with the best sourdough in town.', 'DE', 'EUR', 'pro')
ON CONFLICT (id) DO NOTHING;

-- Demo loyalty programs
INSERT INTO public.loyalty_programs (id, business_id, reward, program_type, collection_methods, stamp_target, point_ratio, is_active)
VALUES
  ('f1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'Free coffee', 'stamps', ARRAY['nfc', 'qr'], 10, NULL, true),
  ('f1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'Bakery discount', 'points', ARRAY['pos_api', 'manual'], NULL, 1.0, true)
ON CONFLICT (id) DO NOTHING;

-- Sample customer cards
INSERT INTO public.customer_cards (id, program_id, customer_id, device_id, current_stamps, current_points, is_anonymous)
VALUES
  ('c1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000002', NULL, 7, 0, false),
  ('c1000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000002', 'a1b2c3d4-0000-0000-0000-000000000002', NULL, 0, 42.50, false),
  ('c1000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000001', NULL, 'device-anon-001', 3, 0, true),
  ('c1000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000003', NULL, 10, 0, false)
ON CONFLICT (id) DO NOTHING;

-- Sample loyalty events
INSERT INTO public.loyalty_events (id, card_id, program_id, event_type, source, value, metadata)
VALUES
  (gen_random_uuid(), 'c1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'stamp', 'nfc', 1, '{"nfc_uid": "04:A1:B2:C3:D4:E5:F6"}'),
  (gen_random_uuid(), 'c1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'stamp', 'qr', 1, '{}'),
  (gen_random_uuid(), 'c1000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000002', 'points_earn', 'pos_api', 15, '{"receipt_id": "R-2024-0001"}'),
  (gen_random_uuid(), 'c1000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000001', 'stamp', 'nfc', 1, '{}')
ON CONFLICT (id) DO NOTHING;

-- Sample reward for Carol (completed stamp card)
INSERT INTO public.rewards (id, card_id, program_id, reward_type, reward_code, status, expires_at)
VALUES
  (gen_random_uuid(), 'c1000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000001', 'free_item', 'RWD-DEMO-001', 'available', now() + interval '30 days')
ON CONFLICT (id) DO NOTHING;

-- Demo NFC tag (aes_key_ref points to business vault secret, populated by migration 011 backfill)
INSERT INTO public.nfc_tags (id, business_id, program_id, tag_uid, aes_key_ref, counter, is_active)
VALUES
  (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', '04A1B2C3D4E5F6', NULL, 42, true)
ON CONFLICT (id) DO NOTHING;

-- Demo QR config (secret_key_ref no longer needed — QR uses business AES key from Vault)
INSERT INTO public.qr_configs (id, program_id, secret_key_ref, rotation_interval_seconds, is_active)
VALUES
  (gen_random_uuid(), 'f1000000-0000-0000-0000-000000000001', 'deprecated:uses_business_vault_key', 30, true)
ON CONFLICT (id) DO NOTHING;

-- Demo API key (pre-computed SHA-256 hash of 'bc_test_demo_key_123')
INSERT INTO public.business_api_keys (id, business_id, key_hash, key_prefix, name, scopes, is_active)
VALUES
  (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', '7a3b9f2c1d4e5f6a8b0c9d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2', 'bc_test_de', 'Development Key', ARRAY['programs:read', 'programs:write', 'customers:read', 'events:read', 'events:write'], true)
ON CONFLICT (id) DO NOTHING;

