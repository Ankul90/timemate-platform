create or replace function public.timemate_get_push_dispatch_secret()
returns text
language sql
security definer
set search_path = pg_catalog
as $function$
  select ds.decrypted_secret
  from vault.decrypted_secrets ds
  where ds.name = 'timemate_push_dispatch_secret'
  limit 1;
$function$;

revoke all on function public.timemate_get_push_dispatch_secret() from public, anon, authenticated;
grant execute on function public.timemate_get_push_dispatch_secret() to service_role;