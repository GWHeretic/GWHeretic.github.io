// Stripe -> Supabase webhook handler (adapted from the Mynah build).
// Keeps products/prices mirrored and records completed checkouts into
// the orders table — that's the fulfillment list for physical copies
// and the entitlement record for ebook delivery.
//
// Deploy:
//   supabase functions deploy stripe-webhooks --no-verify-jwt
//   supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SIGNING_SECRET=whsec_...
// Then add a Stripe webhook endpoint:
//   https://<project-ref>.supabase.co/functions/v1/stripe-webhooks
// subscribed to: product.*, price.*, checkout.session.completed

import Stripe from 'https://esm.sh/stripe@14?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});
const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);
const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET') ?? '';

async function upsertProduct(product: Stripe.Product) {
  const { error } = await supabaseAdmin.from('products').upsert({
    id: product.id,
    active: product.active,
    name: product.name,
    description: product.description ?? null,
    image: product.images?.[0] ?? null,
    metadata: product.metadata,
  });
  if (error) throw error;
}

async function upsertPrice(price: Stripe.Price) {
  const { error } = await supabaseAdmin.from('prices').upsert({
    id: price.id,
    product_id: typeof price.product === 'string' ? price.product : price.product.id,
    active: price.active,
    description: price.nickname ?? null,
    unit_amount: price.unit_amount ?? null,
    currency: price.currency,
    type: price.type,
    metadata: price.metadata,
  });
  if (error) throw error;
}

async function recordOrder(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['line_items'],
  });
  const { error } = await supabaseAdmin.from('orders').upsert({
    session_id: session.id,
    payment_intent: typeof session.payment_intent === 'string'
      ? session.payment_intent : session.payment_intent?.id ?? null,
    email: session.customer_details?.email ?? session.customer_email ?? null,
    customer_name: session.customer_details?.name ?? null,
    amount_total: session.amount_total ?? null,
    currency: session.currency ?? null,
    status: session.payment_status === 'paid' ? 'paid' : session.payment_status ?? 'pending',
    items: session.line_items?.data?.map(i => ({
      description: i.description,
      quantity: i.quantity,
      amount_total: i.amount_total,
      price_id: typeof i.price === 'string' ? i.price : i.price?.id,
    })) ?? [],
    shipping: session.shipping_details ?? null,
  }, { onConflict: 'session_id' });
  if (error) throw error;
}

const relevantEvents = new Set([
  'product.created', 'product.updated', 'product.deleted',
  'price.created', 'price.updated', 'price.deleted',
  'checkout.session.completed',
]);

Deno.serve(async (req) => {
  const signature = req.headers.get('stripe-signature');
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature!, webhookSecret);
  } catch (err) {
    return new Response(`Webhook signature verification failed: ${err.message}`, { status: 400 });
  }

  if (!relevantEvents.has(event.type)) {
    return new Response(JSON.stringify({ received: true }));
  }

  try {
    switch (event.type) {
      case 'product.created':
      case 'product.updated':
        await upsertProduct(event.data.object as Stripe.Product);
        break;
      case 'product.deleted':
        await supabaseAdmin.from('products').delete().eq('id', (event.data.object as Stripe.Product).id);
        break;
      case 'price.created':
      case 'price.updated':
        await upsertPrice(event.data.object as Stripe.Price);
        break;
      case 'price.deleted':
        await supabaseAdmin.from('prices').delete().eq('id', (event.data.object as Stripe.Price).id);
        break;
      case 'checkout.session.completed':
        await recordOrder((event.data.object as Stripe.Checkout.Session).id);
        break;
    }
    return new Response(JSON.stringify({ received: true }));
  } catch (err) {
    console.error('Webhook handler failed:', err);
    return new Response(`Webhook handler failed: ${err.message}`, { status: 400 });
  }
});
