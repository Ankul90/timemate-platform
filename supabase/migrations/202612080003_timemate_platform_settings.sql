-- TimeMate Owner Platform Settings
-- Run this migration in the correct Supabase project: qtiacarwhwhyjimynzol

begin;

create table if not exists public.timemate_platform_settings (
  id smallint primary key default 1 check (id = 1),
  settings jsonb not null default '{
    "site_name": "TimeMate",
    "support_email": "",
    "allow_new_signups": true,
    "maintenance_mode": false,
    "allow_companion_applications": true,
    "require_companion_verification": true,
    "public_feed_enabled": true,
    "comments_enabled": true
  }'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.timemate_platform_settings enable row level security;

drop policy if exists "Owner can read platform settings" on public.timemate_platform_settings;
create policy "Owner can read platform settings"
on public.timemate_platform_settings
for select to authenticated
using (public.timemate_is_admin());

drop policy if exists "Owner can insert platform settings" on public.timemate_platform_settings;
create policy "Owner can insert platform settings"
on public.timemate_platform_settings
for insert to authenticated
with check (public.timemate_is_admin() and updated_by = auth.uid());

drop policy if exists "Owner can update platform settings" on public.timemate_platform_settings;
create policy "Owner can update platform settings"
on public.timemate_platform_settings
for update to authenticated
using (public.timemate_is_admin())
with check (public.timemate_is_admin() and updated_by = auth.uid());

-- These settings contain only public website configuration, never secrets.
drop policy if exists "Public can read platform settings" on public.timemate_platform_settings;
create policy "Public can read platform settings"
on public.timemate_platform_settings
for select to anon, authenticated
using (true);

grant usage on schema public to anon, authenticated;
grant select on public.timemate_platform_settings to anon, authenticated;
grant insert, update on public.timemate_platform_settings to authenticated;

insert into public.timemate_platform_settings (id)
values (1)
on conflict (id) do nothing;

notify pgrst, 'reload schema';

commit;
