/**
 * Postgres-based rate limiting using rate_limit_counters table.
 * No external dependencies (replaces Redis-based rate-limit.ts for MVP).
 * Suitable for low-to-moderate traffic; swap to Redis at scale.
 */

import { createSupabaseAdmin } from './supabase-client.ts';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

/**
 * Check and increment rate limit counter.
 * Uses a single upsert query — atomic, no race conditions.
 *
 * @param key - Rate limit key (e.g., "qr:{businessId}")
 * @param maxRequests - Max requests per window
 * @param windowSeconds - Window duration in seconds
 * @param adminClient - Optional Supabase admin client (avoids creating a duplicate)
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
  adminClient?: ReturnType<typeof createSupabaseAdmin>,
): Promise<RateLimitResult> {
  const supabase = adminClient ?? createSupabaseAdmin();

  // Atomic upsert: increment if within window, reset if window expired
  const { data, error } = await supabase.rpc('check_rate_limit', {
    p_key: key,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  // Compute window reset time
  const now = Math.floor(Date.now() / 1000);
  const resetAt = new Date((Math.floor(now / windowSeconds) + 1) * windowSeconds * 1000);

  if (error) {
    // Fail closed: deny on rate limit check failure (security > availability)
    console.error('Rate limit check failed:', error.message);
    return { allowed: false, remaining: 0, resetAt };
  }

  return {
    allowed: data.allowed,
    remaining: data.remaining,
    resetAt,
  };
}
