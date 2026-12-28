// Create a Stripe Checkout Session for a book purchase.
// One-time payment mode — no auth required (guest checkout).
//
// POST { lookup_key: 'gwh_hardcover'|'gwh_paperback'|'gwh_ebook',
//        success_url, cancel_url }
// ->  { url: 'https://checkout.stripe.com/...' }
//
// Prices are resolved from Stripe by lookup_key so the site config
// never carries raw price ids. Create the prices in the Stripe
// dashboard (one_time) and tag each with its lookup key.
//
// Deploy:
//   supabase functions deploy create-checkout --no-verify-jwt
//   supabase secrets set STRIPE_SECRET_KEY=sk_live_...
//
// --no-verify-jwt: this endpoint is public (no Supabase auth).

import Stripe from 'https://esm.sh/stripe@14?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

// Physical formats collect a shipping address at checkout; ebooks don't.
const PHYSICAL = new Set(['gwh_hardcover', 'gwh_paperback']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: { lookup_key?: string; success_url?: string; cancel_url?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_json' }, 400);
  }
  const { lookup_key, success_url, cancel_url } = body;
  if (!lookup_key || !success_url || !cancel_url) {
    return json({ error: 'missing_params' }, 400);
  }

  const prices = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) return json({ error: 'unknown_lookup_key', lookup_key }, 404);

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [{ price: price.id, quantity: 1 }],
    success_url,
    cancel_url,
    ...(PHYSICAL.has(lookup_key)
      ? {
          shipping_address_collection: { allowed_countries: ['US', 'CA', 'GB', 'AU'] },
          phone_number_collection: { enabled: true },
        }
      : {}),
  });

  return json({ url: session.url });
});
