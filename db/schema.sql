-- Production schema (PostgreSQL / Supabase).
-- The demo runs in memory; this is how the same rules live in the database.

create extension if not exists btree_gist;

create table suites (
  id          text primary key,
  name        text not null,
  capacity    int  not null check (capacity > 0)
);

create table suite_prices (
  suite_id     text references suites(id),
  period       text not null check (period in ('2h', '4h', '12h')),
  amount_cents int  not null check (amount_cents > 0),
  primary key (suite_id, period)
);

create type booking_status as enum ('pending', 'paid', 'expired', 'cancelled');

create table bookings (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  suite_id      text not null references suites(id),
  period        text not null,
  stay          tstzrange not null,              -- [check-in, check-out)
  guest_name    text not null,
  guest_phone   text not null,
  amount_cents  int  not null check (amount_cents > 0),
  status        booking_status not null default 'pending',
  pix_txid      text unique not null,
  expires_at    timestamptz not null,
  paid_at       timestamptz,
  created_at    timestamptz not null default now(),

  -- The real guard against double booking: two active stays of the same suite
  -- (plus 30 min for cleaning) can never overlap, even under concurrent inserts.
  constraint no_overlap exclude using gist (
    suite_id with =,
    tstzrange(lower(stay) - interval '30 minutes', upper(stay) + interval '30 minutes') with &&
  ) where (status in ('pending', 'paid'))
);

create index bookings_suite_stay on bookings using gist (suite_id, stay);

-- Release unpaid holds (run every minute with pg_cron or a scheduled job).
create or replace function expire_pending_bookings() returns int language sql as $$
  with expired as (
    update bookings set status = 'expired'
    where status = 'pending' and expires_at <= now()
    returning 1
  )
  select count(*)::int from expired;
$$;

-- Idempotent confirmation used by the payment webhook.
create or replace function confirm_pix_payment(p_txid text, p_amount_cents int)
returns text language plpgsql as $$
declare b bookings;
begin
  select * into b from bookings where pix_txid = p_txid for update;
  if not found then return 'not_found'; end if;
  if b.status = 'paid' then return 'already_paid'; end if;
  if b.amount_cents <> p_amount_cents then return 'amount_mismatch'; end if;
  if b.status <> 'pending' or b.expires_at <= now() then return 'expired'; end if;
  update bookings set status = 'paid', paid_at = now() where id = b.id;
  return 'confirmed';
end $$;
