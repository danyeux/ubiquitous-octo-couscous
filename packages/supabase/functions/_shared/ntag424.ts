/**
 * NTAG 424 DNA SUN message CMAC verification.
 * Uses AES-128 keys stored in Supabase Vault with in-memory caching.
 *
 * SUN (Secure Unique NFC) message format:
 *   Input data = UID (7 bytes) + counter (3 bytes LE)
 *   CMAC = AES-128-CMAC(key, input_data), truncated to first 8 bytes
 *   URL sends CMAC as 16 hex chars
 */

import { createSupabaseAdmin } from './supabase-client.ts';
import { hexToBytes, bytesToHex, timingSafeEqual } from './crypto-utils.ts';

export interface NfcVerificationResult {
  valid: boolean;
  tagUid: string;
  counter: number;
  error?: string;
}

// ---------------------------------------------------------------------------
// Vault key cache: 5-minute TTL, module-level (persists across requests
// in the same Edge Function instance)
// ---------------------------------------------------------------------------
const KEY_CACHE_TTL_MS = 5 * 60 * 1000;
const keyCache = new Map<string, { key: Uint8Array; fetchedAt: number }>();

/**
 * Retrieve AES-128 key from Vault by business ID, with in-memory caching.
 */
export async function getAesKeyForBusiness(businessId: string): Promise<Uint8Array> {
  const cached = keyCache.get(businessId);
  if (cached && Date.now() - cached.fetchedAt < KEY_CACHE_TTL_MS) {
    return cached.key;
  }

  const supabase = createSupabaseAdmin();

  // Call the secure DB function (SECURITY DEFINER, revoked from anon/authenticated)
  const { data, error } = await supabase.rpc('get_business_aes_key', {
    p_business_id: businessId,
  });

  if (error || !data) {
    throw new Error(`Failed to retrieve AES key for business ${businessId}: ${error?.message ?? 'not found'}`);
  }

  // data is the hex-encoded key string
  const keyBytes = hexToBytes(data as string);
  if (keyBytes.length !== 16) {
    throw new Error(`Invalid AES key length: expected 16 bytes, got ${keyBytes.length}`);
  }

  keyCache.set(businessId, { key: keyBytes, fetchedAt: Date.now() });
  return keyBytes;
}

/**
 * Verify NTAG 424 DNA SUN CMAC.
 *
 * The NTAG 424 DNA chip computes:
 *   input = uid_bytes (7) || counter_bytes (3, little-endian)
 *   full_cmac = AES-128-CMAC(key, input)
 *   transmitted_cmac = first 8 bytes of full_cmac, hex-encoded (16 chars)
 */
export async function verifyCmac(
  uid: string,
  counter: string,
  cmac: string,
  aesKey: Uint8Array,
): Promise<NfcVerificationResult> {
  const counterValue = parseInt(counter, 16);

  if (isNaN(counterValue) || counterValue < 0) {
    return { valid: false, tagUid: uid, counter: 0, error: 'Invalid counter' };
  }

  try {
    // Build SUN input: UID (7 bytes) + counter (3 bytes LE)
    const uidBytes = hexToBytes(uid.replace(/:/g, ''));
    if (uidBytes.length !== 7) {
      return { valid: false, tagUid: uid, counter: counterValue, error: 'Invalid UID length' };
    }

    const counterBytes = new Uint8Array(3);
    counterBytes[0] = counterValue & 0xff;
    counterBytes[1] = (counterValue >> 8) & 0xff;
    counterBytes[2] = (counterValue >> 16) & 0xff;

    const sunInput = new Uint8Array([...uidBytes, ...counterBytes]);

    // Compute AES-128-CMAC
    const computedCmac = await aesCmac(aesKey, sunInput);

    // NTAG 424 transmits first 8 bytes of CMAC as hex (16 chars)
    const expectedHex = bytesToHex(computedCmac.slice(0, 8));
    const providedHex = cmac.toLowerCase();

    // Timing-safe comparison
    if (!timingSafeEqual(expectedHex, providedHex)) {
      return { valid: false, tagUid: uid, counter: counterValue, error: 'CMAC mismatch' };
    }

    return { valid: true, tagUid: uid, counter: counterValue };
  } catch (err) {
    return {
      valid: false,
      tagUid: uid,
      counter: counterValue,
      error: `Verification failed: ${(err as Error).message}`,
    };
  }
}

// ---------------------------------------------------------------------------
// AES-128-CMAC (RFC 4493)
// Implemented using Web Crypto API (available in Deno)
// ---------------------------------------------------------------------------

const BLOCK_SIZE = 16;
const ZERO_BLOCK = new Uint8Array(BLOCK_SIZE);
const RB = 0x87; // Constant for GF(2^128) multiplication

/**
 * Compute AES-128-CMAC per RFC 4493.
 */
async function aesCmac(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'AES-CBC', length: 128 },
    false,
    ['encrypt'],
  );

  // Step 1: Generate subkeys K1, K2
  const L = await aesEncryptBlock(cryptoKey, ZERO_BLOCK);
  const K1 = generateSubkey(L);
  const K2 = generateSubkey(K1);

  // Step 2: Determine number of blocks
  const n = Math.max(1, Math.ceil(message.length / BLOCK_SIZE));
  const isComplete = message.length > 0 && message.length % BLOCK_SIZE === 0;

  // Step 3: Build last block (XOR with K1 or K2)
  let lastBlock: Uint8Array;
  if (isComplete) {
    const msgLastBlock = message.slice((n - 1) * BLOCK_SIZE, n * BLOCK_SIZE);
    lastBlock = xorBytes(msgLastBlock, K1);
  } else {
    const padded = padBlock(message.slice((n - 1) * BLOCK_SIZE));
    lastBlock = xorBytes(padded, K2);
  }

  // Step 4: CBC-MAC
  let x = new Uint8Array(BLOCK_SIZE);
  for (let i = 0; i < n - 1; i++) {
    const block = message.slice(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE);
    const y = xorBytes(x, block);
    x = await aesEncryptBlock(cryptoKey, y);
  }

  const y = xorBytes(x, lastBlock);
  return await aesEncryptBlock(cryptoKey, y);
}

/**
 * Encrypt a single 16-byte block using AES-CBC with zero IV (effectively AES-ECB for one block).
 */
async function aesEncryptBlock(key: CryptoKey, block: Uint8Array): Promise<Uint8Array> {
  const result = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: ZERO_BLOCK },
    key,
    block,
  );
  // AES-CBC returns block + padding block; we only need the first 16 bytes
  return new Uint8Array(result).slice(0, BLOCK_SIZE);
}

/**
 * Generate CMAC subkey by left-shifting and conditional XOR with RB.
 */
function generateSubkey(input: Uint8Array): Uint8Array {
  const output = new Uint8Array(BLOCK_SIZE);
  const overflow = (input[0] & 0x80) !== 0;

  for (let i = 0; i < BLOCK_SIZE - 1; i++) {
    output[i] = ((input[i] << 1) | (input[i + 1] >> 7)) & 0xff;
  }
  output[BLOCK_SIZE - 1] = (input[BLOCK_SIZE - 1] << 1) & 0xff;

  if (overflow) {
    output[BLOCK_SIZE - 1] ^= RB;
  }

  return output;
}

/**
 * Pad incomplete block: append 0x80 then zeros.
 */
function padBlock(data: Uint8Array): Uint8Array {
  const padded = new Uint8Array(BLOCK_SIZE);
  padded.set(data);
  padded[data.length] = 0x80;
  // remaining bytes are already 0
  return padded;
}

// ---------------------------------------------------------------------------
// Utility functions
// ---------------------------------------------------------------------------

function xorBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const result = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) {
    result[i] = a[i] ^ b[i];
  }
  return result;
}

// hexToBytes, bytesToHex, timingSafeEqual imported from crypto-utils.ts
