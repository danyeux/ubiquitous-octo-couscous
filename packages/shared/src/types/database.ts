export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  locale: string;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  website: string | null;
  country: string;
  vat_id: string | null;
  subscription_tier: string;
  subscription_status: string;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyProgram {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  type: 'stamps' | 'points';
  target_stamps: number | null;
  points_per_currency: number | null;
  collection_methods: string[];
  reward_description: string | null;
  is_active: boolean;
  starts_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerCard {
  id: string;
  program_id: string;
  customer_id: string;
  stamps_collected: number;
  points_balance: number;
  total_visits: number;
  last_visit_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyEvent {
  id: string;
  card_id: string;
  program_id: string;
  customer_id: string;
  business_id: string;
  type: 'stamp' | 'points_earn' | 'points_redeem' | 'reward_claimed';
  value: number;
  source: 'nfc' | 'qr' | 'pos_api' | 'web_widget' | 'manual' | 'merge';
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface Reward {
  id: string;
  program_id: string;
  card_id: string;
  customer_id: string;
  code: string;
  description: string;
  status: 'pending' | 'claimed' | 'redeemed' | 'expired';
  claimed_at: string | null;
  redeemed_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface NfcTag {
  id: string;
  business_id: string;
  program_id: string;
  uid: string;
  counter: number;
  is_active: boolean;
  label: string | null;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QrConfig {
  id: string;
  program_id: string;
  business_id: string;
  type: 'static' | 'dynamic' | 'totp';
  secret: string | null;
  rotation_interval_seconds: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WidgetConfig {
  id: string;
  program_id: string;
  business_id: string;
  theme: Record<string, unknown>;
  allowed_origins: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessApiKey {
  id: string;
  business_id: string;
  name: string;
  key_hash: string;
  key_prefix: string;
  scopes: string[];
  is_active: boolean;
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface BusinessWebhook {
  id: string;
  business_id: string;
  url: string;
  events: string[];
  secret: string;
  is_active: boolean;
  last_triggered_at: string | null;
  failure_count: number;
  created_at: string;
  updated_at: string;
}

export interface RateLimitCounter {
  id: string;
  business_id: string;
  api_key_id: string | null;
  endpoint: string;
  window_start: string;
  count: number;
  max_allowed: number;
}
