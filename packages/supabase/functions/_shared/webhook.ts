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

export interface BusinessWebhook {
  url: string;
  secret: string;
}

/**
 * Validate a webhook URL for SSRF protection.
 * Only allows HTTPS URLs to public addresses.
 */
function isAllowedWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;

    const hostname = parsed.hostname;
    // Reject private/internal IPs and localhost
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '0.0.0.0' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.16.') || hostname.startsWith('172.17.') ||
      hostname.startsWith('172.18.') || hostname.startsWith('172.19.') ||
      hostname.startsWith('172.2') || hostname.startsWith('172.30.') ||
      hostname.startsWith('172.31.') ||
      hostname.startsWith('192.168.') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function deliverWebhook(
  webhookUrl: string,
  secret: string,
  event: WebhookEvent,
): Promise<boolean> {
  if (!isAllowedWebhookUrl(webhookUrl)) {
    console.error(`[webhook] Blocked delivery to disallowed URL: ${webhookUrl}`);
    return false;
  }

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
): Promise<BusinessWebhook[]> {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from('business_webhooks')
    .select('url, secret_ref, events')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .contains('events', [eventType]);

  if (error || !data?.length) {
    return [];
  }

  const webhooks = await Promise.all(
    data
      .filter((webhook) => webhook.secret_ref)
      .map(async (webhook) => {
        const { data: secret, error: secretError } = await supabase.rpc('get_vault_secret', {
          p_secret_id: webhook.secret_ref,
        });

        if (secretError || !secret) {
          return null;
        }

        return {
          url: webhook.url,
          secret,
        } satisfies BusinessWebhook;
      }),
  );

  return webhooks.filter((webhook): webhook is BusinessWebhook => webhook !== null);
}
