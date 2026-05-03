/**
 * Shared cryptographic utility functions.
 * Single source of truth — used by ntag424.ts, hmac-qr.ts, api-auth.ts, and internal auth checks.
 */

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Timing-safe string comparison to prevent timing attacks.
 * Uses TextEncoder for consistent byte-level comparison.
 * Always compares full length even on mismatch (XOR accumulation).
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBuf = encoder.encode(a);
  const bBuf = encoder.encode(b);
  const maxLen = Math.max(aBuf.length, bBuf.length);
  let diff = aBuf.length ^ bBuf.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBuf[i] ?? 0) ^ (bBuf[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Validate an internal function secret header.
 * Returns true if the request carries the correct INTERNAL_FUNCTION_SECRET.
 * Uses timing-safe comparison to prevent side-channel attacks.
 */
export function verifyInternalSecret(req: Request): boolean {
  const expected = Deno.env.get('INTERNAL_FUNCTION_SECRET');
  if (!expected) return false;
  const provided = req.headers.get('x-internal-secret');
  if (!provided) return false;
  return timingSafeEqual(expected, provided);
}
