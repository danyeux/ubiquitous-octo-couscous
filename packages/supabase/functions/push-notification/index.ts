import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import type { PushPayload } from '../_shared/push-templates.ts';

/**
 * Sends push notifications via APNS (iOS) and FCM (Android).
 * Receives i18n keys — the mobile app handles translation.
 */
serve(async (req) => {
  try {
    const { user_id, push_token, platform, payload } = await req.json() as {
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

    return new Response(
      JSON.stringify({ sent: success }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

async function sendApns(token: string, payload: PushPayload): Promise<boolean> {
  // TODO: Implement APNS push via HTTP/2
  // Use APNS_KEY_ID and APNS_TEAM_ID from env
  console.log('APNS push:', token, payload);
  return true;
}

async function sendFcm(token: string, payload: PushPayload): Promise<boolean> {
  // TODO: Implement FCM push
  // Use FCM_SERVER_KEY from env
  console.log('FCM push:', token, payload);
  return true;
}
