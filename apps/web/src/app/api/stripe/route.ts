import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  // TODO: Verify webhook signature with Stripe secret
  // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  // const event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);

  try {
    // TODO: Parse and handle Stripe events
    const event = JSON.parse(body);

    switch (event.type) {
      case 'checkout.session.completed':
        // TODO: Activate subscription
        break;
      case 'customer.subscription.updated':
        // TODO: Update subscription status
        break;
      case 'customer.subscription.deleted':
        // TODO: Handle subscription cancellation
        break;
      case 'invoice.payment_succeeded':
        // TODO: Record payment
        break;
      case 'invoice.payment_failed':
        // TODO: Handle failed payment, notify business
        break;
      default:
        console.log(`Unhandled Stripe event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook error:', err);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }
}
