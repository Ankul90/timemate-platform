-- The existing Vault dispatch key is 31 characters; 24+ high-entropy URL-safe characters
-- still provide a strong shared secret and match the Edge Function's constant-time check.
create or replace function private.timemate_dispatch_push_notification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_dispatch_secret text;
begin
  select ds.decrypted_secret
    into v_dispatch_secret
  from vault.decrypted_secrets ds
  where ds.name = 'timemate_push_dispatch_secret'
  limit 1;

  if v_dispatch_secret is null or length(v_dispatch_secret) < 24 then
    return new;
  end if;

  perform net.http_post(
    url := 'https://qtiacarwhwhyjimynzol.supabase.co/functions/v1/timemate-send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-timemate-dispatch-secret', v_dispatch_secret
    ),
    body := jsonb_build_object('notification_id', new.id),
    timeout_milliseconds := 5000
  );

  return new;
exception when others then
  raise warning 'TimeMate push dispatch was not queued: %', sqlerrm;
  return new;
end;
$function$;

create or replace function public.timemate_send_test_push()
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_dispatch_secret text;
  v_notification_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.is_active = true
  ) then
    raise exception 'An active account is required';
  end if;

  select ds.decrypted_secret
    into v_dispatch_secret
  from vault.decrypted_secrets ds
  where ds.name = 'timemate_push_dispatch_secret'
  limit 1;

  if v_dispatch_secret is null or length(v_dispatch_secret) < 24 then
    raise exception 'Push dispatch secret is not configured. Add a secure push secret of at least 24 characters.';
  end if;

  if exists (
    select 1 from public.timemate_notifications n
    where n.user_id = v_user_id
      and n.type = 'push_test'
      and n.created_at > now() - interval '1 minute'
  ) then
    raise exception 'Please wait one minute before sending another test notification';
  end if;

  insert into public.timemate_notifications (user_id, title, message, type)
  values (
    v_user_id,
    'TimeMate test notification',
    'Your TimeMate push notification setup is being tested.',
    'push_test'
  )
  returning id into v_notification_id;

  return v_notification_id;
end;
$function$;

revoke all on function private.timemate_dispatch_push_notification() from public, anon, authenticated;
revoke all on function public.timemate_send_test_push() from public, anon;
grant execute on function public.timemate_send_test_push() to authenticated;