/**
 * HMAC-SHA256 QR token verification.
 * Replaces the old TOTP-based approach (totp-qr.ts).
 *
 * Token generation (server-side, in Next.js /api/qr-token):
 *   nonce = UUID v4
 *   message = "qr_" + business_id + nonce
 *   hmac = HMAC_SHA256(aes_key, message)
 *
 * Token verification (this module):
 *   Recompute HMAC and compare with timing-safe equality.
 */

import { hexToBytes, bytesToHex, timingSafeEqual } from './crypto-utils.ts';

/**
 * Verify a QR HMAC token using the business AES key.
 */
export async function verifyQrHmac(
  businessId: string,
  nonce: string,
  providedHmac: string,
  aesKeyHex: string,
  timestamp?: string,
): Promise<boolean> {
  const message = timestamp
    ? `qr_${businessId}${nonce}${timestamp}`
    : `qr_${businessId}${nonce}`;
  const encoder = new TextEncoder();

  // Import the AES key for HMAC
  const keyBytes = hexToBytes(aesKeyHex);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  // Compute HMAC
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
  const computedHex = bytesToHex(new Uint8Array(signature));

  // Timing-safe comparison
  return timingSafeEqual(computedHex, providedHmac.toLowerCase());
}

/**
 * Check single-use via Postgres used_qr_tokens table.
 * Returns true if this is the first use, false if already used.
 */
export async function checkSingleUseDb(
  supabase: { from: (table: string) => any },
  token: string,
  businessId: string,
): Promise<{ firstUse: boolean }> {
  const { error } = await supabase
    .from('used_qr_tokens')
    .insert({ token, business_id: businessId });

  if (error) {
    // Unique constraint violation (23505) = already used
    if (error.code === '23505') {
      return { firstUse: false };
    }
    throw new Error(`Single-use check failed: ${error.message}`);
  }

  // No error = insert succeeded = first use
  return { firstUse: true };
}

// hexToBytes, bytesToHex, timingSafeEqual imported from crypto-utils.ts
