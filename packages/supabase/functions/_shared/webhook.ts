/**
 * Webhook delivery helper.
 * Signs payloads with HMAC-SHA256 and handles retries.
 */

import { createSupabaseAdmin } from './supabase-client.ts';

export interface WebhookEvent {
  type: string;
  data: Record<string, unknown>;
  timestamp: string;
}

export async function deliverWebhook(
  webhookUrl: string,
  secret: string,
  event: WebhookEvent,
): Promise<boolean> {
  const payload = JSON.stringify(event);
  const signature = await signPayload(payload, secret);

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BonusCard-Signature': signature,
        'X-BonusCard-Timestamp': event.timestamp,
      },
      body: payload,
      signal: AbortSignal.timeout(10000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export async function getWebhooksForBusiness(
  businessId: string,
  eventType: string,
) {
  const supabase = createSupabaseAdmin();
  const { data } = await supabase
    .from('business_webhooks')
    .select('url, secret, events')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .contains('events', [eventType]);

  return data ?? [];
}
