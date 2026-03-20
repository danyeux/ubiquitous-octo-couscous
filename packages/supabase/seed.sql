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
  ('a1b2c3d4-0000-0000-0000-000000000003', 'customer2@example.com', 'Carol Shopper', 'de')
ON CONFLICT (id) DO NOTHING;

-- Demo business
INSERT INTO public.businesses (id, owner_id, name, slug, description, country_code, currency_code, subscription_tier)
VALUES
  ('b1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000001', 'Demo Bakery', 'demo-bakery', 'A cozy neighborhood bakery with the best sourdough in town.', 'DE', 'EUR', 'pro')
ON CONFLICT (id) DO NOTHING;

-- Demo loyalty programs
INSERT INTO public.loyalty_programs (id, business_id, name, description, program_type, collection_methods, stamp_target, point_ratio, is_active)
VALUES
  ('p1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', '10th Coffee Free', 'Collect 10 stamps and get a free coffee!', 'stamps', ARRAY['nfc', 'qr'], 10, NULL, true),
  ('p1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'Bakery Points', 'Earn 1 point per EUR spent. Redeem for baked goods.', 'points', ARRAY['pos_api', 'manual'], NULL, 1.0, true)
ON CONFLICT (id) DO NOTHING;

-- Sample customer cards
INSERT INTO public.customer_cards (id, program_id, customer_id, device_id, current_stamps, current_points, is_anonymous)
VALUES
  ('c1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000002', NULL, 7, 0, false),
  ('c1000000-0000-0000-0000-000000000002', 'p1000000-0000-0000-0000-000000000002', 'a1b2c3d4-0000-0000-0000-000000000002', NULL, 0, 42.50, false),
  ('c1000000-0000-0000-0000-000000000003', 'p1000000-0000-0000-0000-000000000001', NULL, 'device-anon-001', 3, 0, true),
  ('c1000000-0000-0000-0000-000000000004', 'p1000000-0000-0000-0000-000000000001', 'a1b2c3d4-0000-0000-0000-000000000003', NULL, 10, 0, false)
ON CONFLICT (id) DO NOTHING;

-- Sample loyalty events
INSERT INTO public.loyalty_events (id, card_id, program_id, event_type, source, value, metadata)
VALUES
  (uuid_generate_v4(), 'c1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', 'stamp', 'nfc', 1, '{"nfc_uid": "04:A1:B2:C3:D4:E5:F6"}'),
  (uuid_generate_v4(), 'c1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', 'stamp', 'qr', 1, '{}'),
  (uuid_generate_v4(), 'c1000000-0000-0000-0000-000000000002', 'p1000000-0000-0000-0000-000000000002', 'points_earn', 'pos_api', 15, '{"receipt_id": "R-2024-0001"}'),
  (uuid_generate_v4(), 'c1000000-0000-0000-0000-000000000004', 'p1000000-0000-0000-0000-000000000001', 'stamp', 'nfc', 1, '{}')
ON CONFLICT (id) DO NOTHING;

-- Sample reward for Carol (completed stamp card)
INSERT INTO public.rewards (id, card_id, program_id, reward_type, reward_code, status, expires_at)
VALUES
  (uuid_generate_v4(), 'c1000000-0000-0000-0000-000000000004', 'p1000000-0000-0000-0000-000000000001', 'free_item', 'RWD-DEMO-001', 'available', now() + interval '30 days')
ON CONFLICT (id) DO NOTHING;

-- Demo NFC tag
INSERT INTO public.nfc_tags (id, business_id, program_id, tag_uid, aes_key_ref, counter, is_active)
VALUES
  (uuid_generate_v4(), 'b1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', '04:A1:B2:C3:D4:E5:F6', 'vault:nfc_key_demo', 42, true)
ON CONFLICT DO NOTHING;

-- Demo QR config
INSERT INTO public.qr_configs (id, program_id, secret_key, rotation_interval_seconds, is_active)
VALUES
  (uuid_generate_v4(), 'p1000000-0000-0000-0000-000000000001', 'demo-totp-secret-base32', 30, true)
ON CONFLICT DO NOTHING;

-- Demo API key (hash of 'bc_test_demo_key_123')
INSERT INTO public.business_api_keys (id, business_id, key_hash, key_prefix, name, scopes, is_active)
VALUES
  (uuid_generate_v4(), 'b1000000-0000-0000-0000-000000000001', encode(digest('bc_test_demo_key_123', 'sha256'), 'hex'), 'bc_test_de', 'Development Key', ARRAY['programs:read', 'programs:write', 'customers:read', 'events:read', 'events:write'], true)
ON CONFLICT DO NOTHING;
