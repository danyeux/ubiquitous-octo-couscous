import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';

export type AccountRole = 'user' | 'admin';

export type AuthBusiness = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Single source of truth for the business identity image; null → initials fallback. */
  logo_url: string | null;
  subscription_tier: string;
  timezone: string;
  onboarded_at: string | null;
  has_published_location: boolean;
};

export type AuthUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: AccountRole;
  business: AuthBusiness | null;
};

export type AuthBusinessUser = AuthUser & { business: AuthBusiness };

type AuthContextRow = {
  full_name: string | null;
  role: string | null;
  business_id: string | null;
  business_name: string | null;
  business_slug: string | null;
  business_description: string | null;
  business_logo_url: string | null;
  subscription_tier: string | null;
  business_timezone: string | null;
  onboarded_at: string | null;
  has_published_location: boolean | null;
};

async function loadUser(): Promise<AuthUser | null> {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Single round-trip: profile + business + onboarding flags via the
  // `get_auth_context()` RPC (see migration 20260501120000_unified_onboarding).
  const { data } = await supabase.rpc('get_auth_context').maybeSingle<AuthContextRow>();

  const role: AccountRole = data?.role === 'admin' ? 'admin' : 'user';

  const business: AuthBusiness | null = data?.business_id
    ? {
        id: data.business_id,
        name: data.business_name ?? '',
        slug: data.business_slug ?? '',
        description: data.business_description,
        logo_url: data.business_logo_url,
        subscription_tier: data.subscription_tier ?? 'free',
        timezone: data.business_timezone ?? 'UTC',
        onboarded_at: data.onboarded_at,
        has_published_location: data.has_published_location === true,
      }
    : null;

  return {
    id: user.id,
    email: user.email!,
    full_name: data?.full_name ?? null,
    role,
    business,
  };
}

const getCachedUser = cache(loadUser);

export async function getUser(): Promise<AuthUser | null> {
  return getCachedUser();
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCachedUser();
  if (!user) redirect('/login');
  return user;
}

// Dashboard gate: user must have a business with onboarded_at set AND at least
// one published location. If any of those is missing, send to /onboarding.
//
// The proxy runs the same check; this is defence-in-depth for the layout.
export async function requireOnboardedBusiness(): Promise<AuthBusinessUser> {
  const user = await getCachedUser();
  if (!user) redirect('/login');
  if (!user.business || !user.business.onboarded_at || !user.business.has_published_location) {
    console.warn(
      '[auth] requireOnboardedBusiness reached without completed onboarding — proxy gate may have regressed',
    );
    redirect('/onboarding');
  }
  return user as AuthBusinessUser;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await getCachedUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/dashboard');
  return user;
}
