-- TimeMate reliability and security improvements (2026-12-12)
-- Payment, Razorpay, wallet and payout functions are intentionally untouched.

create or replace function public.timemate_self_service_companion_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if coalesce(public.timemate_is_admin(), false) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.verification_status := 'pending';
    new.verified_at := null;
  elsif tg_op = 'UPDATE' then
    new.status := old.status;
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
  end if;

  return new;
end;
$function$;

drop policy if exists "Users can create their own active companion profile" on public.companion_profiles;
create policy "Users can create their own active companion profile"
on public.companion_profiles for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending');

-- Remove redundant companion SELECT policies; the retained policy covers
-- approved listings and each member's own application, while admins retain access.
drop policy if exists "Anyone can view approved companions" on public.companion_profiles;
drop policy if exists "View approved companions" on public.companion_profiles;
drop policy if exists "timemate_view_approved_companions" on public.companion_profiles;
drop policy if exists "Users can view own companion application" on public.companion_profiles;
drop policy if exists "View own companion application" on public.companion_profiles;
drop policy if exists "TimeMate users can view own companion application" on public.companion_profiles;
drop policy if exists "timemate_view_own_companion_application" on public.companion_profiles;

create or replace function public.timemate_notify_connection_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_actor_name text;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    select nullif(trim(full_name), '') into v_actor_name
    from public.profiles where id = new.sender_id;

    insert into public.timemate_notifications (user_id, title, message, type)
    values (new.receiver_id, 'New connection request',
      coalesce(v_actor_name, 'A TimeMate member') || ' sent you a connection request.',
      'connection_request');
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('accepted', 'rejected') then
    select nullif(trim(full_name), '') into v_actor_name
    from public.profiles where id = new.receiver_id;

    insert into public.timemate_notifications (user_id, title, message, type)
    values (new.sender_id,
      case when new.status = 'accepted' then 'Connection request accepted' else 'Connection request declined' end,
      coalesce(v_actor_name, 'A TimeMate member') ||
        case when new.status = 'accepted' then ' accepted your connection request.' else ' declined your connection request.' end,
      'connection_update');
  end if;
  return new;
end;
$function$;

drop trigger if exists timemate_notify_connection_request on public.timemate_connection_requests;
create trigger timemate_notify_connection_request
after insert or update of status on public.timemate_connection_requests
for each row execute function public.timemate_notify_connection_request();

revoke all on function public.timemate_notify_connection_request() from public, anon, authenticated;
revoke all on function public.timemate_self_service_companion_status() from public, anon, authenticated;

alter policy "Social posts public read" on public.timemate_posts
using (
  status = 'active'
  and exists (
    select 1 from public.timemate_platform_settings ps
    where ps.id = 1 and coalesce((ps.settings->>'public_feed_enabled')::boolean, true)
  )
);

alter policy "Social comments public read" on public.timemate_post_comments
using (
  status = 'active'
  and exists (
    select 1 from public.timemate_posts p
    where p.id = timemate_post_comments.post_id and p.status = 'active' and p.comments_enabled = true
  )
  and exists (
    select 1 from public.timemate_platform_settings ps
    where ps.id = 1 and coalesce((ps.settings->>'comments_enabled')::boolean, true)
  )
);

alter policy "Social likes public read" on public.timemate_post_likes
using (
  exists (select 1 from public.timemate_posts p where p.id = timemate_post_likes.post_id and p.status = 'active')
  and exists (
    select 1 from public.timemate_platform_settings ps
    where ps.id = 1 and coalesce((ps.settings->>'public_feed_enabled')::boolean, true)
  )
);

drop policy if exists "Chat participants read shared chat media" on storage.objects;
create policy "Chat participants read shared chat media"
on storage.objects for select to authenticated
using (
  bucket_id = 'timemate-chat-media'
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[2]
      and auth.uid() in (c.participant_a, c.participant_b)
  )
);
