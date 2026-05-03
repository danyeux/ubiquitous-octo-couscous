// Wrapper around the existing `check_rate_limit()` Postgres RPC.
//
// The RPC is REVOKEd from anon/authenticated, so we call it via the admin
// client (service role). This matches the edge-function pattern from
// packages/supabase/functions/_shared/rate-limit-pg.ts.
//
// Returns { allowed, remaining }. Caller is responsible for short-circuiting
// to a 429 response when allowed is false.

import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export async function checkRateLimit(opts: {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('check_rate_limit', {
    p_key: opts.key,
    p_max_requests: opts.maxRequests,
    p_window_seconds: opts.windowSeconds,
  });

  // Fail-closed on DB errors — don't let a flaky DB become a Google billing
  // attack vector.
  if (error || !data) {
    return { allowed: false, remaining: 0 };
  }

  const r = data as { allowed?: boolean; remaining?: number };
  return {
    allowed: r.allowed === true,
    remaining: typeof r.remaining === 'number' ? r.remaining : 0,
  };
}
