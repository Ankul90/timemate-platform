-- Lock down internal SECURITY DEFINER trigger functions and expose only read-only timezone metadata.
begin;

revoke all on function public.timemate_sync_profile_country_fields() from public, anon, authenticated;
revoke all on function public.timemate_enforce_companion_country_from_profile() from public, anon, authenticated;
revoke all on function public.timemate_sync_companion_location_after_profile_change() from public, anon, authenticated;

grant select on public.timemate_country_timezones to authenticated;
drop policy if exists "Authenticated users can read country time zones" on public.timemate_country_timezones;
create policy "Authenticated users can read country time zones"
  on public.timemate_country_timezones
  for select to authenticated
  using (true);

commit;