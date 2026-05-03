import type { SupabaseClient } from '@supabase/supabase-js';

// Onboarding completion is defined as:
//   businesses.onboarded_at IS NOT NULL
//   AND there exists at least one business_locations row for the business with
//       status = 'published' AND geo_point IS NOT NULL
//
// Until any of those is true, the user must go through `/onboarding`.
//
// Called by the proxy on every `onboarded-business` route. The single round-
// trip through `get_auth_context()` returns role + business + onboarding
// flags so we don't need a separate `hasBusinessFor()` query plus an
// `onboarded_at` lookup.
export type OnboardingStatus = {
  has_business: boolean;
  is_onboarded: boolean;
  has_published_location: boolean;
  role: 'user' | 'admin';
};

type AuthContextRow = {
  role: string | null;
  business_id: string | null;
  onboarded_at: string | null;
  has_published_location: boolean | null;
};

export async function getOnboardingStatus(
  supabase: SupabaseClient,
): Promise<OnboardingStatus> {
  const { data } = await supabase.rpc('get_auth_context').maybeSingle<AuthContextRow>();

  const role: 'user' | 'admin' = data?.role === 'admin' ? 'admin' : 'user';
  const has_business = data?.business_id != null;
  const has_published_location = data?.has_published_location === true;
  const is_onboarded = has_business && data?.onboarded_at != null && has_published_location;

  return { has_business, is_onboarded, has_published_location, role };
}
