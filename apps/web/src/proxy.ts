import { NextResponse, type NextRequest } from 'next/server';

import { classifyHost, subdomainHostFor } from '@/lib/host';
import { getOnboardingStatus } from '@/lib/onboarding-status';
import { routePolicy } from '@/lib/route-policy';
import { securityHeadersFor } from '@/lib/security-headers';
import { updateSession } from '@/lib/supabase/session';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Prefer the Host header in production (proxies/load-balancers may rewrite
  // the URL); fall back to nextUrl.host for environments where the Host
  // header isn't propagated (some test runners).
  const rawHost = request.headers.get('host') || request.nextUrl.host || '';
  const hostKind = classifyHost(rawHost);
  const policy = routePolicy(pathname);

  // 1. Wrong host → redirect to the correct subdomain.
  // Use 308 to preserve method (covers POST /logout, though in practice
  // these only ever fire same-origin from forms rendered on the right host).
  if (hostKind !== 'unknown' && hostKind !== policy.host) {
    const url = request.nextUrl.clone();
    url.host = subdomainHostFor(rawHost, policy.host);
    return NextResponse.redirect(url, 308);
  }

  // 2. Refresh session + read user.
  const { user, supabase, supabaseResponse } = await updateSession(request);

  // 3. Apply per-host security headers.
  const headers = securityHeadersFor(hostKind);
  for (const [key, value] of Object.entries(headers)) {
    supabaseResponse.headers.set(key, value);
  }

  // 4. Public routes — let through, but if an authed user lands on /login or
  // /register, send them onward (the onboarded-business gate below will route
  // them to /onboarding if they haven't completed it).
  if (policy.auth === 'public') {
    if ((pathname === '/login' || pathname === '/register') && user) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // 5. Authed routes — require a session.
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  // 6. Onboarded-business gate. The single rule that locks businessless or
  // un-onboarded users (mobile-app accounts on the web, businesses with no
  // published location, businesses created before onboarded_at was set) to
  // /onboarding + /logout. Skipped for 'authed' (login/register/onboarding/
  // logout) and 'admin' (handled at the admin layout's requireAdmin()).
  if (policy.auth === 'onboarded-business') {
    const status = await getOnboardingStatus(supabase);
    if (!status.is_onboarded) {
      const url = request.nextUrl.clone();
      url.pathname = '/onboarding';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    // Skip static assets, the API namespace, and well-known root-only files
    // that must NOT redirect across subdomains.
    '/((?!_next/static|_next/image|favicon.ico|api/|manifest\\.json|robots\\.txt|sitemap\\.xml|\\.well-known/).*)',
  ],
};
