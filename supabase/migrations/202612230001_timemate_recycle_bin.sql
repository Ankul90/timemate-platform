-- TimeMate Recycle Bin foundation
-- Additive migration. Existing records are retained; deletion is soft until an explicit purge.
begin;

alter table public.companion_profiles
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id) on delete set null;

alter table public.timemate_posts
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id) on delete set null;

alter table public.timemate_post_comments
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id) on delete set null;

create table if not exists public.timemate_recycle_bin (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  entity_type text not null check (entity_type in ('companion_application','post','comment','profile_photo')),
  entity_id uuid not null,
  item_label text not null default 'Deleted item',
  item_path text,
  deleted_at timestamptz not null default now(),
  deleted_by uuid not null references auth.users(id) on delete restrict,
  restored_at timestamptz,
  purged_at timestamptz,
  constraint timemate_recycle_bin_state_check check (not (restored_at is not null and purged_at is not null))
);

create index if not exists timemate_recycle_bin_owner_idx
  on public.timemate_recycle_bin(owner_id, deleted_at desc)
  where restored_at is null and purged_at is null;

alter table public.timemate_recycle_bin enable row level security;

drop policy if exists "Recycle bin owner read own" on public.timemate_recycle_bin;
create policy "Recycle bin owner read own"
on public.timemate_recycle_bin for select to authenticated
using (owner_id = auth.uid() or public.timemate_is_admin());

drop policy if exists "Recycle bin admin full access" on public.timemate_recycle_bin;
create policy "Recycle bin admin read all"
on public.timemate_recycle_bin for select to authenticated
using (public.timemate_is_admin());

grant select on public.timemate_recycle_bin to authenticated;


-- Prevent clients from bypassing Recycle Bin by directly changing soft-delete markers.
create or replace function public.timemate_guard_recycle_bin_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $guard$
declare
  v_action text := current_setting('timemate.recycle_bin_action', true);
begin
  if new.deleted_at is distinct from old.deleted_at then
    if (new.deleted_at is null and v_action is distinct from 'restore')
       or (new.deleted_at is not null and v_action is distinct from 'delete') then
      raise exception 'Use the TimeMate Recycle Bin action to change deleted state.';
    end if;
  end if;
  return new;
end;
$guard$;

drop trigger if exists timemate_guard_recycle_bin_state on public.companion_profiles;
create trigger timemate_guard_recycle_bin_state
before update of deleted_at on public.companion_profiles
for each row execute function public.timemate_guard_recycle_bin_state();

drop trigger if exists timemate_guard_recycle_bin_state on public.timemate_posts;
create trigger timemate_guard_recycle_bin_state
before update of deleted_at on public.timemate_posts
for each row execute function public.timemate_guard_recycle_bin_state();

drop trigger if exists timemate_guard_recycle_bin_state on public.timemate_post_comments;
create trigger timemate_guard_recycle_bin_state
before update of deleted_at on public.timemate_post_comments
for each row execute function public.timemate_guard_recycle_bin_state();

create or replace function public.timemate_recycle_bin_delete(p_type text, p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_bin_id uuid;
  v_label text;
  v_path text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;

  perform set_config('timemate.recycle_bin_action', 'delete', true);

  if p_type = 'companion_application' then
    select user_id, coalesce(nullif(city,''), 'Companion application')
      into v_owner, v_label
    from public.companion_profiles
    where id = p_id and deleted_at is null;
    if not found then raise exception 'Item not found or already deleted.'; end if;
    if v_owner <> auth.uid() and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;
    update public.companion_profiles set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
  elsif p_type = 'post' then
    select author_id, coalesce(nullif(left(body,100),''), 'Photo / media post')
      into v_owner, v_label
    from public.timemate_posts
    where id = p_id and deleted_at is null;
    if not found then raise exception 'Item not found or already deleted.'; end if;
    if v_owner <> auth.uid() and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;
    update public.timemate_posts set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
  elsif p_type = 'profile_photo' then
    if p_id <> auth.uid() and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;
    select id, avatar_url into v_owner, v_path
    from public.profiles where id = p_id and avatar_url is not null;
    if not found then raise exception 'Profile photo not found.'; end if;
    v_label := 'Profile photo';
    update public.profiles set avatar_url = null, updated_at = now() where id = p_id;
  elsif p_type = 'comment' then
    select user_id, coalesce(nullif(left(body,100),''), 'Comment')
      into v_owner, v_label
    from public.timemate_post_comments
    where id = p_id and deleted_at is null;
    if not found then raise exception 'Item not found or already deleted.'; end if;
    if v_owner <> auth.uid() and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;
    update public.timemate_post_comments set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
  else
    raise exception 'Unsupported item type.';
  end if;

  insert into public.timemate_recycle_bin(owner_id, entity_type, entity_id, item_label, item_path, deleted_by)
  values (v_owner, p_type, p_id, v_label,
    case when p_type = 'profile_photo' then v_path else null end, auth.uid())
  returning id into v_bin_id;
  return v_bin_id;
end;
$$;

create or replace function public.timemate_recycle_bin_restore(p_bin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.timemate_recycle_bin%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_item from public.timemate_recycle_bin where id = p_bin_id
    and restored_at is null and purged_at is null for update;
  if not found then raise exception 'Recycle Bin item not found.'; end if;
  if v_item.owner_id <> (select auth.uid()) and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;

  perform set_config('timemate.recycle_bin_action', 'restore', true);

  if v_item.entity_type = 'companion_application' then
    update public.companion_profiles set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
    if not found then raise exception 'Companion application no longer exists or is already active.'; end if;
  elsif v_item.entity_type = 'post' then
    update public.timemate_posts set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
    if not found then raise exception 'Post no longer exists or is already active.'; end if;
  elsif v_item.entity_type = 'comment' then
    update public.timemate_post_comments set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
    if not found then raise exception 'Comment no longer exists or is already active.'; end if;
  elsif v_item.entity_type = 'profile_photo' then
    update public.profiles set avatar_url = v_item.item_path, updated_at = now()
    where id = v_item.entity_id and (id = (select auth.uid()) or public.timemate_is_admin());
    if not found then raise exception 'Profile no longer exists or photo could not be restored.'; end if;
  end if;

  update public.timemate_recycle_bin set restored_at = now() where id = p_bin_id;
  return true;
end;
$$;

create or replace function public.timemate_recycle_bin_purge(p_bin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.timemate_recycle_bin%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_item from public.timemate_recycle_bin where id = p_bin_id
    and restored_at is null and purged_at is null for update;
  if not found then raise exception 'Recycle Bin item not found.'; end if;
  if v_item.owner_id <> auth.uid() and not public.timemate_is_admin() then raise exception 'Not allowed.'; end if;

  if v_item.entity_type = 'companion_application' then
    if exists(select 1 from public.bookings b where b.companion_id = v_item.entity_id) then
      raise exception 'Booking-linked companion records are protected and cannot be permanently deleted.';
    end if;
    delete from public.companion_profiles where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'post' then
    delete from public.timemate_posts where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'comment' then
    delete from public.timemate_post_comments where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'profile_photo' then
    -- Storage deletion must be completed by a trusted server workflow first.
    raise exception 'Profile photo purge is disabled until secure Storage cleanup is configured.';
  end if;

  delete from public.timemate_recycle_bin where id = p_bin_id;
  return true;
end;
$$;

revoke all on function public.timemate_guard_recycle_bin_state() from public, anon, authenticated;
revoke all on function public.timemate_recycle_bin_delete(text, uuid) from public, anon;
revoke all on function public.timemate_recycle_bin_restore(uuid) from public, anon;
revoke all on function public.timemate_recycle_bin_purge(uuid) from public, anon;
grant execute on function public.timemate_recycle_bin_delete(text, uuid) to authenticated;
grant execute on function public.timemate_recycle_bin_restore(uuid) to authenticated;
grant execute on function public.timemate_recycle_bin_purge(uuid) to authenticated;

-- Hide soft-deleted records from ordinary reads while preserving admin review and owner recovery.
drop policy if exists "TimeMate approved companions visible" on public.companion_profiles;
create policy "TimeMate approved companions visible"
on public.companion_profiles for select to anon, authenticated
using (deleted_at is null and (status = 'approved' or user_id = (select auth.uid())));

drop policy if exists "Social posts owner or approved profile access" on public.timemate_posts;
create policy "Social posts owner or approved profile access"
on public.timemate_posts for select to authenticated
using (deleted_at is null and (author_id = (select auth.uid()) or private.timemate_has_full_profile_access(author_id, (select auth.uid()))));

drop policy if exists "Social comments public read" on public.timemate_post_comments;
create policy "Social comments public read"
on public.timemate_post_comments for select to anon, authenticated
using (deleted_at is null and status = 'active'
  and exists (select 1 from public.timemate_posts p where p.id = post_id and p.deleted_at is null and p.status = 'active' and p.comments_enabled = true)
  and exists (select 1 from public.profiles p where p.id = user_id and p.is_active = true)
  and exists (select 1 from public.timemate_platform_settings ps where ps.id = 1
    and coalesce((ps.settings ->> 'public_feed_enabled')::boolean, true) = true
    and coalesce((ps.settings ->> 'comments_enabled')::boolean, true) = true));

-- Keep SECURITY DEFINER RPCs private to authenticated callers, never PUBLIC/anon.



-- Public feed RPC must also exclude soft-deleted posts (SECURITY DEFINER bypasses table RLS).
create or replace function public.timemate_get_public_feed(p_limit integer default 50)
returns table(
  id uuid, author_id uuid, author_name_snapshot text, author_avatar_url_snapshot text,
  body text, media_path text, status text, comments_enabled boolean,
  created_at timestamptz, updated_at timestamptz, song_title text, song_url text, song_audio_path text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id,p.author_id,p.author_name_snapshot,p.author_avatar_url_snapshot,
         p.body,p.media_path,p.status,p.comments_enabled,p.created_at,p.updated_at,
         p.song_title,p.song_url,p.song_audio_path
  from public.timemate_posts p
  join public.profiles author on author.id = p.author_id and author.is_active = true
  where p.status = 'active'
    and p.deleted_at is null
    and exists (
      select 1 from public.timemate_platform_settings ps
      where ps.id = 1
        and coalesce((ps.settings ->> 'public_feed_enabled')::boolean, true) = true
    )
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit,50),50));
$function$;

revoke all on function public.timemate_get_public_feed(integer) from public, anon;
grant execute on function public.timemate_get_public_feed(integer) to authenticated;


-- Block direct row deletion: all supported deletes must go through the audited Recycle Bin RPC.
drop policy if exists "timemate_admin_delete_companion_applications" on public.companion_profiles;
drop policy if exists "timemate_users_delete_own_companion_application" on public.companion_profiles;
drop policy if exists "Social posts own delete" on public.timemate_posts;
drop policy if exists "Social comments own delete" on public.timemate_post_comments;

-- Replace the existing read policies using their exact live names.
drop policy if exists "TimeMate approved companions visible" on public.companion_profiles;
create policy "TimeMate approved companions visible"
on public.companion_profiles for select to anon, authenticated
using (deleted_at is null and (status = 'approved' or user_id = (select auth.uid())));

drop policy if exists "Social posts owner or approved profile access" on public.timemate_posts;
create policy "Social posts owner or approved profile access"
on public.timemate_posts for select to authenticated
using (deleted_at is null and
  (author_id = (select auth.uid()) or private.timemate_has_full_profile_access(author_id, (select auth.uid()))));

drop policy if exists "Social comments public read" on public.timemate_post_comments;
create policy "Social comments public read"
on public.timemate_post_comments for select to authenticated
using (deleted_at is null and status = 'active'
  and exists (select 1 from public.timemate_posts p where p.id = post_id and p.deleted_at is null and p.status = 'active' and p.comments_enabled = true)
  and exists (select 1 from public.profiles p where p.id = user_id and p.is_active = true)
  and exists (select 1 from public.timemate_platform_settings ps where ps.id = 1
    and coalesce((ps.settings ->> 'public_feed_enabled')::boolean, true) = true
    and coalesce((ps.settings ->> 'comments_enabled')::boolean, true) = true));




commit;
