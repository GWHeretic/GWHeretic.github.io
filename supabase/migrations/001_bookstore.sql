-- GWHeretic bookstore schema
-- Run in the Supabase SQL editor (Dashboard → SQL → New query).
--
-- One-time-purchase model (no subscriptions, no user accounts):
--   products/prices — Stripe catalog mirror, kept in sync by the
--     stripe-webhooks edge function (used to render live prices later)
--   orders — one row per completed Checkout Session; the fulfillment
--     record for physical copies and the entitlement record for ebooks

create table if not exists public.products (
  id          text primary key,          -- Stripe product id (prod_...)
  active      boolean,
  name        text,
  description text,
  image       text,
  metadata    jsonb
);

create table if not exists public.prices (
  id           text primary key,         -- Stripe price id (price_...)
  product_id   text references public.products(id),
  active       boolean,
  description  text,
  unit_amount  integer,
  currency     text,
  type         text,                     -- 'one_time'
  metadata     jsonb
);

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  session_id      text unique not null,  -- Stripe checkout session id
  payment_intent  text,
  email           text,
  customer_name   text,
  amount_total    integer,               -- cents
  currency        text,
  status          text not null default 'paid',  -- paid / refunded / fulfilled
  items           jsonb,                 -- line items snapshot
  shipping        jsonb,                 -- shipping address snapshot (physical)
  created_at      timestamptz not null default now()
);

create index if not exists orders_email_idx on public.orders (email);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- Catalog rows are world-readable (the site renders prices from them);
-- orders are written by the webhook's service role only — no public
-- read access (they carry customer PII).
alter table public.products enable row level security;
alter table public.prices enable row level security;
alter table public.orders enable row level security;

create policy "products_public_read" on public.products
  for select using (true);
create policy "prices_public_read" on public.prices
  for select using (true);
-- orders: no policies → service-role writes only, no public reads.
