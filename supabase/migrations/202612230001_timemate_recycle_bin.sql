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
using (owner_id = auth.uid());

drop policy if exists "Recycle bin admin full access" on public.timemate_recycle_bin;
create policy "Recycle bin admin full access"
on public.timemate_recycle_bin for all to authenticated
using (public.timemate_is_admin())
with check (public.timemate_is_admin());

grant select on public.timemate_recycle_bin to authenticated;

create or replace function public.timemate_recycle_bin_delete(p_type text, p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_bin_id uuid;
  v_label text;
  v_path text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;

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
set search_path = public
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
    update public.companion_profiles set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'post' then
    update public.timemate_posts set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'comment' then
    update public.timemate_post_comments set deleted_at = null, deleted_by = null where id = v_item.entity_id and deleted_at is not null;
  elsif v_item.entity_type = 'profile_photo' then
    update public.profiles set avatar_url = v_item.item_path, updated_at = now()
    where id = v_item.entity_id and (id = auth.uid() or public.timemate_is_admin());
  end if;

  update public.timemate_recycle_bin set restored_at = now() where id = p_bin_id;
  return true;
end;
$$;

create or replace function public.timemate_recycle_bin_purge(p_bin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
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
    -- The Storage object is removed by the authenticated client after this record is purged.
    update public.profiles set avatar_url = null, updated_at = now()
    where id = v_item.entity_id and (id = auth.uid() or public.timemate_is_admin());
  end if;

  delete from public.timemate_recycle_bin where id = p_bin_id;
  return true;
end;
$$;

grant execute on function public.timemate_recycle_bin_delete(text, uuid) to authenticated;
grant execute on function public.timemate_recycle_bin_restore(uuid) to authenticated;
grant execute on function public.timemate_recycle_bin_purge(uuid) to authenticated;

commit;
