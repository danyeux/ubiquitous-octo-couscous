/**
 * API key authentication for POS integrations.
 * Keys are hashed with PBKDF2 (310k iterations) and compared timing-safe.
 */

import { createSupabaseAdmin } from './supabase-client.ts';

export interface ApiKeyAuth {
  businessId: string;
  scopes: string[];
  keyId: string;
}

export async function verifyApiKey(authHeader: string): Promise<ApiKeyAuth | null> {
  if (!authHeader.startsWith('Bearer ')) return null;

  const apiKey = authHeader.slice(7);
  const prefix = apiKey.slice(0, 8);

  const supabase = createSupabaseAdmin();
  const { data: keys, error } = await supabase
    .from('business_api_keys')
    .select('id, business_id, key_hash, scopes, is_active')
    .eq('key_prefix', prefix)
    .eq('is_active', true);

  if (error || !keys?.length) return null;

  for (const key of keys) {
    const hash = await hashApiKey(apiKey);
    if (timingSafeEqual(hash, key.key_hash)) {
      // Update last_used_at
      await supabase
        .from('business_api_keys')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', key.id);

      return {
        businessId: key.business_id,
        scopes: key.scopes,
        keyId: key.id,
      };
    }
  }

  return null;
}

async function hashApiKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(key);
  const salt = encoder.encode('bonuscard-api-key-salt');

  const baseKey = await crypto.subtle.importKey('raw', keyData, 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 },
    baseKey,
    256,
  );

  return btoa(String.fromCharCode(...new Uint8Array(derived)));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}
