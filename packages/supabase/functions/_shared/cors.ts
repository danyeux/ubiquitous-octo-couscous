/**
 * CORS configuration with origin allowlist.
 * Only allows requests from known BonusCard domains.
 */

const ALLOWED_ORIGINS = [
  'https://bonuscard.cz',
  'https://www.bonuscard.cz',
  'https://app.bonuscard.cz',
  'http://localhost:3000',
  'http://localhost:8081',
];

const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, x-internal-secret, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

export function getCorsHeaders(origin?: string | null): Record<string, string> {
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    return { ...BASE_HEADERS, 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
  }
  // No Access-Control-Allow-Origin header if origin is not in the allowlist
  return { ...BASE_HEADERS, Vary: 'Origin' };
}

/** @deprecated Use getCorsHeaders(origin) instead. Kept for backward compat during migration. */
export const corsHeaders = {
  ...BASE_HEADERS,
  'Access-Control-Allow-Origin': '*',
};

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('Origin');
    return new Response('ok', { headers: getCorsHeaders(origin) });
  }
  return null;
}

/**
 * Build JSON response headers with proper CORS for the given request.
 */
export function jsonHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  return { ...getCorsHeaders(origin), 'Content-Type': 'application/json' };
}
