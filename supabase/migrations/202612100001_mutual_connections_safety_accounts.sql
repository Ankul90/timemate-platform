-- TimeMate unified safety + mutual connection migration
-- Run once in Supabase SQL Editor. Safe to re-run where practical.
begin;

alter table public.profiles
  add column if not exists is_active boolean not null default true,
  add column if not exists disabled_reason text,
  add column if not exists disabled_at timestamptz,
  add column if not exists disabled_by uuid references auth.users(id);

create table if not exists public.timemate_connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','cancelled')),
  message text,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint timemate_connection_no_self check (sender_id <> receiver_id)
);
create index if not exists timemate_connection_requests_receiver_idx
  on public.timemate_connection_requests(receiver_id, status, created_at desc);
create index if not exists timemate_connection_requests_sender_idx
  on public.timemate_connection_requests(sender_id, status, created_at desc);
create unique index if not exists timemate_one_pending_connection_direction
  on public.timemate_connection_requests(sender_id, receiver_id)
  where status = 'pending';

create table if not exists public.timemate_connections (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  accepted_request_id uuid references public.timemate_connection_requests(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint timemate_connection_ordered check (user_a < user_b),
  unique(user_a, user_b)
);

alter table public.timemate_connection_requests enable row level security;
alter table public.timemate_connections enable row level security;

drop policy if exists "Members read own connection requests" on public.timemate_connection_requests;
create policy "Members read own connection requests"
on public.timemate_connection_requests for select to authenticated
using (sender_id = auth.uid() or receiver_id = auth.uid() or public.timemate_is_admin());

drop policy if exists "Members send connection requests" on public.timemate_connection_requests;
create policy "Members send connection requests"
on public.timemate_connection_requests for insert to authenticated
with check (
  sender_id = auth.uid()
  and sender_id <> receiver_id
  and status = 'pending'
  and exists (select 1 from public.profiles p where p.id = sender_id and p.is_active = true)
  and exists (select 1 from public.profiles p where p.id = receiver_id and p.is_active = true)
  and not public.timemate_is_admin()
);

drop policy if exists "Recipient responds to connection requests" on public.timemate_connection_requests;
create policy "Recipient responds to connection requests"
on public.timemate_connection_requests for update to authenticated
using (receiver_id = auth.uid() and status = 'pending')
with check (receiver_id = auth.uid() and status in ('accepted','rejected'));

drop policy if exists "Participants read connections" on public.timemate_connections;
create policy "Participants read connections"
on public.timemate_connections for select to authenticated
using (user_a = auth.uid() or user_b = auth.uid() or public.timemate_is_admin());

create or replace function public.timemate_guard_connection_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.sender_id <> auth.uid() or new.status <> 'pending' or new.sender_id = new.receiver_id then
      raise exception 'Invalid connection request.';
    end if;
    if not exists (select 1 from public.profiles where id = new.sender_id and is_active = true)
       or not exists (select 1 from public.profiles where id = new.receiver_id and is_active = true) then
      raise exception 'Both accounts must be active.';
    end if;
    new.message := left(coalesce(new.message, ''), 500);
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if public.timemate_is_admin() then
      return new;
    end if;
    if old.receiver_id <> auth.uid()
       or old.status <> 'pending'
       or new.sender_id <> old.sender_id
       or new.receiver_id <> old.receiver_id
       or new.message is distinct from old.message
       or new.created_at is distinct from old.created_at
       or new.status not in ('accepted','rejected') then
      raise exception 'Only the recipient can accept or reject a pending request.';
    end if;
    new.responded_at := now();
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists timemate_guard_connection_request on public.timemate_connection_requests;
create trigger timemate_guard_connection_request
before insert or update on public.timemate_connection_requests
for each row execute function public.timemate_guard_connection_request();

create or replace function public.timemate_create_connection_after_accept()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  a uuid;
  b uuid;
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    a := least(new.sender_id, new.receiver_id);
    b := greatest(new.sender_id, new.receiver_id);
    insert into public.timemate_connections(user_a, user_b, accepted_request_id)
    values (a, b, new.id)
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists timemate_create_connection_after_accept on public.timemate_connection_requests;
create trigger timemate_create_connection_after_accept
after update of status on public.timemate_connection_requests
for each row execute function public.timemate_create_connection_after_accept();

create or replace function public.timemate_is_connected(p_user_one uuid, p_user_two uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.timemate_connections c
    where c.user_a = least(p_user_one, p_user_two)
      and c.user_b = greatest(p_user_one, p_user_two)
  );
$$;

-- General reports: either customers or companions can be reported.
alter table public.timemate_safety_reports
  add column if not exists reported_user_id uuid references auth.users(id) on delete set null;
alter table public.timemate_safety_reports
  alter column companion_id drop not null;

create index if not exists timemate_safety_reports_target_idx
  on public.timemate_safety_reports(reported_user_id, created_at desc);

-- Admin-only account state changes. Members cannot change their own is_active flag.
drop policy if exists "Profiles owner account management" on public.profiles;
create policy "Profiles owner account management"
on public.profiles for update to authenticated
using (public.timemate_is_admin())
with check (public.timemate_is_admin());

-- Prevent ordinary members from editing protected account-control columns.
create or replace function public.timemate_guard_profile_account_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $guard$
begin
  if auth.uid() is not null and not public.timemate_is_admin() then
    new.is_active := old.is_active;
    new.disabled_reason := old.disabled_reason;
    new.disabled_at := old.disabled_at;
    new.disabled_by := old.disabled_by;
  end if;
  if new.is_active then
    new.disabled_reason := null;
    new.disabled_at := null;
    new.disabled_by := null;
  elsif old.is_active and not new.is_active then
    new.disabled_at := now();
    new.disabled_by := auth.uid();
  end if;
  return new;
end;
$guard$;

drop trigger if exists timemate_guard_profile_account_state on public.profiles;
create trigger timemate_guard_profile_account_state
before update on public.profiles
for each row execute function public.timemate_guard_profile_account_state();

commit;
