import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { deliverWebhook, getWebhooksForBusiness } from '../_shared/webhook.ts';

/**
 * Delivers webhook events to registered business endpoints.
 * Called internally after stamp/reward events.
 */
serve(async (req) => {
  try {
    const { business_id, event_type, data } = await req.json();

    const webhooks = await getWebhooksForBusiness(business_id, event_type);

    const results = await Promise.allSettled(
      webhooks.map((webhook) =>
        deliverWebhook(webhook.url, webhook.secret, {
          type: event_type,
          data,
          timestamp: new Date().toISOString(),
        })
      ),
    );

    const delivered = results.filter((r) => r.status === 'fulfilled' && r.value).length;
    const failed = results.length - delivered;

    return new Response(
      JSON.stringify({ delivered, failed, total: results.length }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
