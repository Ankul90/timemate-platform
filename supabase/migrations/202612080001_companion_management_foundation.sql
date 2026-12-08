-- TimeMate Point 3 - Companion Management foundation
-- Safe, additive migration. Does not drop or modify existing user data.
-- Run this file in Supabase SQL Editor.

begin;

do $$
begin
  if to_regprocedure('public.timemate_is_admin()') is null then
    raise exception 'Required function public.timemate_is_admin() is missing. Restore/check the TimeMate admin function before running this migration.';
  end if;
end $$;

create table if not exists public.companion_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  bio text not null default '',
  city text not null,
  hourly_rate numeric(10,2) not null check (hourly_rate > 0),
  activities text[] not null default '{}',
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','suspended')),
  is_available boolean not null default false,
  profile_photo_path text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','pending','verified','rejected')),
  verification_submitted_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists companion_profiles_public_idx
  on public.companion_profiles(status, is_available, created_at desc);
create index if not exists companion_profiles_city_idx
  on public.companion_profiles(lower(city));

create table if not exists public.companion_verification_submissions (
  id uuid primary key default gen_random_uuid(),
  companion_id uuid not null references public.companion_profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  file_path text not null,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewer_note text
);

create index if not exists companion_verification_queue_idx
  on public.companion_verification_submissions(status, submitted_at desc);

alter table public.companion_profiles enable row level security;
alter table public.companion_verification_submissions enable row level security;

drop policy if exists "Companion profiles public approved read" on public.companion_profiles;
create policy "Companion profiles public approved read"
on public.companion_profiles for select
using (status = 'approved');

drop policy if exists "Companion profiles owner read own" on public.companion_profiles;
create policy "Companion profiles owner read own"
on public.companion_profiles for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Companion profiles admin full access" on public.companion_profiles;
create policy "Companion profiles admin full access"
on public.companion_profiles for all to authenticated
using (public.timemate_is_admin())
with check (public.timemate_is_admin());

drop policy if exists "Companion profiles user insert own" on public.companion_profiles;
create policy "Companion profiles user insert own"
on public.companion_profiles for insert to authenticated
with check (
  auth.uid() = user_id
  and status = 'pending'
  and verification_status = 'unverified'
  and verified_by is null
  and verified_at is null
  and admin_notes is null
);

drop policy if exists "Companion profiles user update own" on public.companion_profiles;
create policy "Companion profiles user update own"
on public.companion_profiles for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Verification owner read own" on public.companion_verification_submissions;
create policy "Verification owner read own"
on public.companion_verification_submissions for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Verification admin full access" on public.companion_verification_submissions;
create policy "Verification admin full access"
on public.companion_verification_submissions for all to authenticated
using (public.timemate_is_admin())
with check (public.timemate_is_admin());

drop policy if exists "Verification owner submit own" on public.companion_verification_submissions;
create policy "Verification owner submit own"
on public.companion_verification_submissions for insert to authenticated
with check (
  auth.uid() = user_id
  and status = 'pending'
  and reviewed_at is null
  and reviewed_by is null
  and reviewer_note is null
);

-- Prevent applicants from approving themselves or changing reviewer fields.
create or replace function public.timemate_guard_companion_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.timemate_is_admin() then
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.user_id <> auth.uid() then
      raise exception 'You can only create your own companion profile.';
    end if;
    new.status := 'pending';
    new.verification_status := 'unverified';
    new.verification_submitted_at := null;
    new.verified_at := null;
    new.verified_by := null;
  else
    if old.user_id <> auth.uid() then
      raise exception 'You can only edit your own companion profile.';
    end if;

    new.user_id := old.user_id;
    new.status := old.status;
    new.verification_status := old.verification_status;
    new.verification_submitted_at := old.verification_submitted_at;
    new.verified_at := old.verified_at;
    new.verified_by := old.verified_by;

    if old.status = 'approved' and (
      new.bio is distinct from old.bio
      or new.city is distinct from old.city
      or new.hourly_rate is distinct from old.hourly_rate
      or new.activities is distinct from old.activities
      or new.profile_photo_path is distinct from old.profile_photo_path
    ) then
      new.status := 'pending';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists timemate_guard_companion_profile on public.companion_profiles;
create trigger timemate_guard_companion_profile
before insert or update on public.companion_profiles
for each row execute function public.timemate_guard_companion_profile();

-- Ensure a verification upload can only reference the applicant's own companion profile.
create or replace function public.timemate_guard_companion_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $
declare
  profile_owner uuid;
begin
  select user_id into profile_owner
  from public.companion_profiles
  where id = new.companion_id;

  if profile_owner is null or profile_owner <> new.user_id then
    raise exception 'Verification must belong to your own companion profile.';
  end if;

  if new.user_id <> auth.uid() and not public.timemate_is_admin() then
    raise exception 'You can only submit your own verification.';
  end if;

  if not public.timemate_is_admin() then
    new.status := 'pending';
    new.reviewed_at := null;
    new.reviewed_by := null;
    new.reviewer_note := null;
  end if;

  return new;
end;
$;

drop trigger if exists timemate_guard_companion_verification on public.companion_verification_submissions;
create trigger timemate_guard_companion_verification
before insert or update on public.companion_verification_submissions
for each row execute function public.timemate_guard_companion_verification();

-- Public display photos and private verification selfies are separate buckets.
insert into storage.buckets (id, name, public)
values ('timemate-companion-photos', 'timemate-companion-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('timemate-companion-verification', 'timemate-companion-verification', false)
on conflict (id) do nothing;

drop policy if exists "Companion photo public read" on storage.objects;
create policy "Companion photo public read"
on storage.objects for select
using (bucket_id = 'timemate-companion-photos');

drop policy if exists "Companion photo upload own folder" on storage.objects;
create policy "Companion photo upload own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'timemate-companion-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Companion photo update own folder" on storage.objects;
create policy "Companion photo update own folder"
on storage.objects for update to authenticated
using (
  bucket_id = 'timemate-companion-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'timemate-companion-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Companion verification upload own folder" on storage.objects;
create policy "Companion verification upload own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'timemate-companion-verification'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Companion verification owner read own" on storage.objects;
create policy "Companion verification owner read own"
on storage.objects for select to authenticated
using (
  bucket_id = 'timemate-companion-verification'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Companion verification admin read" on storage.objects;
create policy "Companion verification admin read"
on storage.objects for select to authenticated
using (
  bucket_id = 'timemate-companion-verification'
  and public.timemate_is_admin()
);

commit;
