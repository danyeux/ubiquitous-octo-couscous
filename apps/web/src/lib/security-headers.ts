import type { HostKind } from './host';

type HeaderMap = Record<string, string>;

const SHARED_HEADERS: HeaderMap = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const SUPABASE_CONNECT = 'https://*.supabase.co wss://*.supabase.co';
const STRIPE_CONNECT = 'https://api.stripe.com';

const isDev = process.env.NODE_ENV === 'development';
const evalSrc = isDev ? " 'unsafe-eval'" : '';

// CSP is host-tiered:
//   root  — marketing site, allows inline styles for hero animations
//   app   — dashboard, same as root minus eval outside dev
//   admin — strictest: no inline scripts (admin only ships Next bundles)
function cspFor(host: HostKind): string {
  const baseConnect = `'self' ${SUPABASE_CONNECT} ${STRIPE_CONNECT}`;
  if (host === 'admin') {
    return [
      "default-src 'self'",
      `script-src 'self'${evalSrc}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      `connect-src ${baseConnect}`,
      "frame-ancestors 'none'",
    ].join('; ') + ';';
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${evalSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${baseConnect}`,
    "frame-ancestors 'none'",
  ].join('; ') + ';';
}

export function securityHeadersFor(host: HostKind): HeaderMap {
  return {
    ...SHARED_HEADERS,
    'Content-Security-Policy': cspFor(host),
  };
}
