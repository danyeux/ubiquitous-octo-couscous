/**
 * Redis-based rate limiting via Upstash.
 * Sliding window counter pattern.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL')!;
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN')!;

  const now = Math.floor(Date.now() / 1000);
  const windowKey = `ratelimit:${key}:${Math.floor(now / windowSeconds)}`;

  // Increment counter
  const incrResponse = await fetch(`${redisUrl}/incr/${windowKey}`, {
    headers: { Authorization: `Bearer ${redisToken}` },
  });
  const { result: count } = await incrResponse.json();

  // Set expiry on first request in window
  if (count === 1) {
    await fetch(`${redisUrl}/expire/${windowKey}/${windowSeconds}`, {
      headers: { Authorization: `Bearer ${redisToken}` },
    });
  }

  const resetAt = new Date((Math.floor(now / windowSeconds) + 1) * windowSeconds * 1000);

  return {
    allowed: count <= maxRequests,
    remaining: Math.max(0, maxRequests - count),
    resetAt,
  };
}
