/**
 * API key authentication for POS integrations.
 * Keys are hashed with PBKDF2 (310k iterations) with per-key salt and compared timing-safe.
 */

import { createSupabaseAdmin } from './supabase-client.ts';
import { timingSafeEqual } from './crypto-utils.ts';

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
    .select('id, business_id, key_hash, salt, scopes, is_active')
    .eq('key_prefix', prefix)
    .eq('is_active', true);

  if (error || !keys?.length) return null;

  for (const key of keys) {
    const hash = await hashApiKey(apiKey, key.salt);
    if (timingSafeEqual(hash, key.key_hash)) {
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

export function hasApiScope(auth: ApiKeyAuth, requiredScope: string): boolean {
  return auth.scopes.includes('*') || auth.scopes.includes(requiredScope);
}

/** Generate a cryptographically random salt for a new API key. */
export function generateApiKeySalt(): string {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...saltBytes));
}

async function hashApiKey(key: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(key);
  const saltBytes = encoder.encode(salt);

  const baseKey = await crypto.subtle.importKey('raw', keyData, 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: 310000 },
    baseKey,
    256,
  );

  return btoa(String.fromCharCode(...new Uint8Array(derived)));
}
