import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { jsonHeaders } from '../_shared/cors.ts';
import { verifyInternalSecret } from '../_shared/crypto-utils.ts';
import { deliverWebhook, getWebhooksForBusiness } from '../_shared/webhook.ts';
import { internalError } from '../_shared/error-response.ts';

/**
 * Delivers webhook events to registered business endpoints.
 * Called internally after stamp/reward events.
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

    const { business_id, event_type, data } = await req.json();

    const webhooks = await getWebhooksForBusiness(business_id, event_type);

    const results = await Promise.allSettled(
      webhooks.map((webhook) =>
        deliverWebhook(webhook.url, webhook.secret, {
          type: event_type,
          data,
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    const delivered = results.filter((result) => result.status === 'fulfilled' && result.value).length;
    const failed = results.length - delivered;

    return new Response(JSON.stringify({ delivered, failed, total: results.length }), {
      status: 200,
      headers: jsonHeaders(req),
    });
  } catch (error) {
    return internalError(error, 'deliver-webhook', req);
  }
});
