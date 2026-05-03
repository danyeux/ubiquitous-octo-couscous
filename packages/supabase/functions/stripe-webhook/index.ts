import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { getStripe } from '../_shared/stripe-client.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { internalError } from '../_shared/error-response.ts';

serve(async (req) => {
  try {
    const stripe = getStripe();
    const body = await req.text();
    const signature = req.headers.get('stripe-signature')!;

    const event = stripe.webhooks.constructEvent(
      body,
      signature,
      Deno.env.get('STRIPE_WEBHOOK_SECRET')!,
    );

    const supabase = createSupabaseAdmin();

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const tier = determineTier(subscription.items.data[0]?.price.id);

        await supabase
          .from('businesses')
          .update({
            subscription_tier: tier,
            stripe_subscription_id: subscription.id,
          })
          .eq('stripe_customer_id', subscription.customer);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        await supabase
          .from('businesses')
          .update({ subscription_tier: 'free', stripe_subscription_id: null })
          .eq('stripe_customer_id', subscription.customer);
        break;
      }

      case 'invoice.payment_failed': {
        // TODO: Send notification to business owner
        break;
      }
    }

    const origin = req.headers.get('Origin');
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return internalError(error, 'stripe-webhook', req);
  }
});

function determineTier(priceId: string): string {
  const starterPriceId = Deno.env.get('STRIPE_PRICE_STARTER');
  const proPriceId = Deno.env.get('STRIPE_PRICE_PRO');

  if (priceId === proPriceId) return 'pro';
  if (priceId === starterPriceId) return 'starter';
  return 'free';
}
