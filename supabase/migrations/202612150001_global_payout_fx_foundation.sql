-- TimeMate: secure international payout quote and provider audit foundation.
-- Additive only: existing INR wallet balances and payout records remain unchanged.

begin;

alter table public.timemate_wallet_payout_requests
  add column if not exists destination_country_code text,
  add column if not exists destination_amount_minor bigint,
  add column if not exists destination_fee_minor bigint,
  add column if not exists destination_fee_currency text,
  add column if not exists fx_rate numeric(24,12),
  add column if not exists fx_quote_id text,
  add column if not exists fx_quote_expires_at timestamptz,
  add column if not exists fx_quoted_at timestamptz,
  add column if not exists provider_transfer_id text,
  add column if not exists provider_status text,
  add column if not exists idempotency_key uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'timemate_payout_destination_country_code_chk') then
    alter table public.timemate_wallet_payout_requests
      add constraint timemate_payout_destination_country_code_chk
      check (destination_country_code is null or destination_country_code ~ '^[A-Z]{2}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'timemate_payout_destination_amount_chk') then
    alter table public.timemate_wallet_payout_requests
      add constraint timemate_payout_destination_amount_chk
      check (destination_amount_minor is null or destination_amount_minor > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'timemate_payout_destination_fee_chk') then
    alter table public.timemate_wallet_payout_requests
      add constraint timemate_payout_destination_fee_chk
      check (destination_fee_minor is null or destination_fee_minor >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'timemate_payout_fx_rate_chk') then
    alter table public.timemate_wallet_payout_requests
      add constraint timemate_payout_fx_rate_chk
      check (fx_rate is null or fx_rate > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'timemate_payout_destination_currency_chk') then
    alter table public.timemate_wallet_payout_requests
      add constraint timemate_payout_destination_currency_chk
      check (destination_currency ~ '^[A-Z]{3}$');
  end if;
end $$;

create unique index if not exists timemate_payout_idempotency_key_uidx
  on public.timemate_wallet_payout_requests(idempotency_key)
  where idempotency_key is not null;
create index if not exists timemate_payout_provider_transfer_idx
  on public.timemate_wallet_payout_requests(provider, provider_transfer_id)
  where provider_transfer_id is not null;

create table if not exists public.timemate_payout_fx_quotes (
  id uuid primary key default gen_random_uuid(),
  companion_user_id uuid not null references auth.users(id) on delete cascade,
  source_amount_minor bigint not null check (source_amount_minor > 0),
  source_currency text not null default 'INR' check (source_currency = 'INR'),
  destination_country_code text not null check (destination_country_code ~ '^[A-Z]{2}$'),
  destination_currency text not null check (destination_currency ~ '^[A-Z]{3}$'),
  provider text not null check (provider in ('wise')),
  provider_quote_id text not null,
  fx_rate numeric(24,12) not null check (fx_rate > 0),
  destination_amount_minor bigint not null check (destination_amount_minor > 0),
  fee_minor bigint not null default 0 check (fee_minor >= 0),
  fee_currency text not null check (fee_currency ~ '^[A-Z]{3}$'),
  expires_at timestamptz not null,
  status text not null default 'quoted'
    check (status in ('quoted','accepted','expired','used','cancelled')),
  payout_request_id uuid references public.timemate_wallet_payout_requests(id) on delete set null,
  provider_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index if not exists timemate_payout_fx_provider_quote_uidx
  on public.timemate_payout_fx_quotes(provider, provider_quote_id);
create index if not exists timemate_payout_fx_quotes_user_idx
  on public.timemate_payout_fx_quotes(companion_user_id, created_at desc);

alter table public.timemate_payout_fx_quotes enable row level security;
revoke all on public.timemate_payout_fx_quotes from anon;
revoke insert, update, delete on public.timemate_payout_fx_quotes from authenticated;
grant select on public.timemate_payout_fx_quotes to authenticated;

drop policy if exists "Companions view own payout FX quotes" on public.timemate_payout_fx_quotes;
create policy "Companions view own payout FX quotes"
  on public.timemate_payout_fx_quotes
  for select to authenticated
  using (companion_user_id = (select auth.uid()) or public.timemate_is_admin());

create table if not exists public.timemate_payout_provider_events (
  id uuid primary key default gen_random_uuid(),
  payout_request_id uuid not null references public.timemate_wallet_payout_requests(id) on delete cascade,
  provider text not null check (provider in ('wise')),
  provider_event_id text not null,
  event_type text not null,
  provider_status text,
  payload_redacted jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

alter table public.timemate_payout_provider_events enable row level security;
revoke all on public.timemate_payout_provider_events from anon;
revoke all on public.timemate_payout_provider_events from authenticated;
grant select on public.timemate_payout_provider_events to authenticated;

drop policy if exists "Owner views payout provider events" on public.timemate_payout_provider_events;
create policy "Owner views payout provider events"
  on public.timemate_payout_provider_events
  for select to authenticated
  using (public.timemate_is_admin());

commit;
