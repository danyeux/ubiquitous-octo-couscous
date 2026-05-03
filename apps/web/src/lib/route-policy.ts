import type { HostLabel } from './host';

export type RouteAuth = 'public' | 'authed' | 'onboarded-business' | 'admin';

export type RoutePolicy = {
  host: HostLabel;
  auth: RouteAuth;
};

// Single source of truth for "which host owns this path, and what auth tier
// does it require." Flat function (not a config map) so the matrix is one
// scroll to read and trivial to grep.
export function routePolicy(rawPathname: string): RoutePolicy {
  const pathname = normalize(rawPathname);

  if (pathname === '/' || pathname === '/s' || pathname.startsWith('/s/')) {
    return { host: 'root', auth: 'public' };
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { host: 'admin', auth: 'admin' };
  }
  if (pathname === '/login' || pathname === '/register') {
    return { host: 'app', auth: 'public' };
  }
  if (pathname === '/onboarding' || pathname === '/logout') {
    return { host: 'app', auth: 'authed' };
  }
  return { host: 'app', auth: 'onboarded-business' };
}

function normalize(pathname: string): string {
  if (!pathname) return '/';
  const lowered = pathname.toLowerCase();
  if (lowered === '/') return '/';
  return lowered.replace(/\/+$/, '') || '/';
}
