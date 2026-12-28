-- Email capture for release notifications (no user accounts).
-- The site's NotifyForm inserts with the anon key; nothing reads rows
-- back over the API — exports happen in the dashboard. Run after
-- 001_bookstore.sql.

create extension if not exists citext;

create table if not exists public.notify_signups (
  email      citext primary key,   -- case-insensitive; pk doubles as dedupe
  source     text,                 -- which placement captured it (home/buy)
  created_at timestamptz not null default now()
);

alter table public.notify_signups enable row level security;

-- anon can insert but never select/update/delete: the list is
-- write-only from the public site.
create policy "notify_signups_public_insert" on public.notify_signups
  for insert with check (true);
