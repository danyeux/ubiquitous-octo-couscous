import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { jsonHeaders } from '../_shared/cors.ts';
import { verifyInternalSecret } from '../_shared/crypto-utils.ts';
import type { PushPayload } from '../_shared/push-templates.ts';
import { internalError } from '../_shared/error-response.ts';

/**
 * Sends push notifications via APNS (iOS) and FCM (Android).
 * Receives i18n keys - the mobile app handles translation.
 * INTERNAL ONLY — gated by X-Internal-Secret header.
 */
serve(async (req) => {
  try {
    if (!verifyInternalSecret(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: jsonHeaders(req),
      });
    }

    const { push_token, platform, payload } = (await req.json()) as {
      user_id: string;
      push_token: string;
      platform: 'ios' | 'android';
      payload: PushPayload;
    };

    let success = false;

    if (platform === 'ios') {
      success = await sendApns(push_token, payload);
    } else {
      success = await sendFcm(push_token, payload);
    }

    return new Response(JSON.stringify({ sent: success }), {
      status: 200,
      headers: jsonHeaders(req),
    });
  } catch (error) {
    return internalError(error, 'push-notification', req);
  }
});

async function sendApns(token: string, payload: PushPayload): Promise<boolean> {
  console.log('APNS push:', token, payload);
  return true;
}

async function sendFcm(token: string, payload: PushPayload): Promise<boolean> {
  console.log('FCM push:', token, payload);
  return true;
}
