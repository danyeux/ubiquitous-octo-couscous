export type SubscriptionTier = 'free' | 'starter' | 'pro';

export interface TierLimits {
  maxPrograms: number;
  maxMethods: number;
  maxNfcTags: number;
  maxCustomers: number;
  features: readonly string[];
  apiCallsPerDay: number;
  price: {
    amount: number;
    currency: string;
  };
}

export interface SubscriptionStatus {
  tier: SubscriptionTier;
  is_active: boolean;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  usage: {
    programs: number;
    customers: number;
    apiCallsToday: number;
    nfcTags: number;
  };
  limits: TierLimits;
}
