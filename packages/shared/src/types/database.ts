export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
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
  country_code: string;
  currency_code: string;
  subscription_tier: 'free' | 'starter' | 'pro';
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyProgram {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  program_type: 'stamps' | 'points';
  collection_methods: string[];
  stamp_target: number | null;
  point_ratio: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerCard {
  id: string;
  program_id: string;
  customer_id: string | null;
  device_id: string | null;
  current_stamps: number;
  current_points: number;
  is_anonymous: boolean;
  anonymous_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyEvent {
  id: string;
  card_id: string;
  program_id: string;
  event_type: string;
  source: 'nfc' | 'qr' | 'pos_api' | 'web_widget' | 'manual' | 'merge';
  value: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Reward {
  id: string;
  card_id: string;
  program_id: string;
  reward_type: string;
  reward_code: string;
  status: 'available' | 'redeemed' | 'expired';
  redeemed_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NfcTag {
  id: string;
  business_id: string;
  program_id: string;
  tag_uid: string;
  aes_key_ref: string | null;
  counter: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface QrConfig {
  id: string;
  program_id: string;
  secret_key: string;
  rotation_interval_seconds: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WidgetConfig {
  id: string;
  program_id: string;
  allowed_origins: string[];
  theme: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessApiKey {
  id: string;
  business_id: string;
  key_hash: string;
  key_prefix: string;
  name: string;
  scopes: string[];
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessWebhook {
  id: string;
  business_id: string;
  url: string;
  events: string[];
  secret: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RateLimitCounter {
  key: string;
  count: number;
  window_start: string;
}
