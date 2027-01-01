-- TimeMate recycle-bin RPCs: ownership-checked soft deletion and restoration.
-- Private message content is archived only in the caller's personal bin.
-- No payment, wallet, payout, or gateway tables are referenced.

create or replace function public.timemate_personal_recycle_delete(
  p_source_table text,
  p_record_id uuid,
  p_source_section text default null
) returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_row jsonb;
  v_owner uuid;
  v_bin_id uuid;
  v_section text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  if p_source_table = 'timemate_posts' then
    select to_jsonb(p), p.author_id into v_row, v_owner
    from public.timemate_posts p where p.id = p_record_id for update;
    v_section := coalesce(p_source_section, 'feed');
  elsif p_source_table = 'timemate_post_comments' then
    select to_jsonb(c), c.user_id into v_row, v_owner
    from public.timemate_post_comments c where c.id = p_record_id for update;
    v_section := coalesce(p_source_section, 'feed');
  elsif p_source_table = 'messages' then
    select to_jsonb(m), m.sender_id into v_row, v_owner
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.id = p_record_id and v_uid in (c.participant_a, c.participant_b)
    for update of m;
    if v_row is null then raise exception 'Message not found or access denied'; end if;
    -- Message deletion is per-user. Preserve the original message for the other participant.
    insert into public.timemate_personal_recycle_bin
      (owner_id, source_table, source_record_id, source_section, record_snapshot)
    values (v_uid, 'messages', p_record_id, coalesce(p_source_section,'chat'), v_row)
    returning id into v_bin_id;
    insert into public.message_hidden_for_me(message_id,user_id)
      values(p_record_id,v_uid) on conflict do nothing;
    return v_bin_id;
  elsif p_source_table = 'companion_profiles' then
    select to_jsonb(cp), cp.user_id into v_row, v_owner
    from public.companion_profiles cp where cp.id = p_record_id for update;
    v_section := coalesce(p_source_section, 'companion-profile');
  elsif p_source_table = 'profiles' then
    select to_jsonb(pr), pr.id into v_row, v_owner
    from public.profiles pr where pr.id = p_record_id for update;
    v_section := coalesce(p_source_section, 'profile');
  else
    raise exception 'Unsupported personal recycle-bin source';
  end if;

  if v_row is null or v_owner <> v_uid then
    raise exception 'Record not found or not owned by current user';
  end if;

  insert into public.timemate_personal_recycle_bin
    (owner_id, source_table, source_record_id, source_section, record_snapshot)
  values (v_uid, p_source_table, p_record_id, v_section, v_row)
  returning id into v_bin_id;

  if p_source_table = 'timemate_posts' then
    delete from public.timemate_posts where id = p_record_id and author_id = v_uid;
  elsif p_source_table = 'timemate_post_comments' then
    delete from public.timemate_post_comments where id = p_record_id and user_id = v_uid;
  elsif p_source_table = 'companion_profiles' then
    delete from public.companion_profiles where id = p_record_id and user_id = v_uid;
  elsif p_source_table = 'profiles' then
    raise exception 'Profile deletion must use account-deletion flow; profile data is not hard-deleted from this RPC';
  end if;
  return v_bin_id;
end;
$$;

create or replace function public.timemate_personal_recycle_restore(p_bin_id uuid)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_bin public.timemate_personal_recycle_bin%rowtype;
  v_snapshot jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select * into v_bin from public.timemate_personal_recycle_bin
   where id = p_bin_id and owner_id = v_uid and restored_at is null
     and permanently_deleted_at is null and expires_at > now()
   for update;
  if not found then raise exception 'Recycle item not found, expired, or not owned by current user'; end if;
  v_snapshot := v_bin.record_snapshot;

  if v_bin.source_table = 'messages' then
    delete from public.message_hidden_for_me
      where message_id = v_bin.source_record_id and user_id = v_uid;
  elsif v_bin.source_table = 'timemate_posts' then
    insert into public.timemate_posts
      (id,author_id,author_name_snapshot,author_avatar_url_snapshot,body,media_path,status,comments_enabled,created_at,updated_at,song_title,song_url,song_audio_path)
    values
      ((v_snapshot->>'id')::uuid,(v_snapshot->>'author_id')::uuid,v_snapshot->>'author_name_snapshot',
       v_snapshot->>'author_avatar_url_snapshot',coalesce(v_snapshot->>'body',''),v_snapshot->>'media_path',
       coalesce(v_snapshot->>'status','active'),coalesce((v_snapshot->>'comments_enabled')::boolean,true),
       coalesce((v_snapshot->>'created_at')::timestamptz,now()),now(),v_snapshot->>'song_title',
       v_snapshot->>'song_url',v_snapshot->>'song_audio_path')
    on conflict (id) do nothing;
  elsif v_bin.source_table = 'timemate_post_comments' then
    insert into public.timemate_post_comments(id,post_id,user_id,parent_comment_id,body,status,created_at,updated_at)
    values ((v_snapshot->>'id')::uuid,(v_snapshot->>'post_id')::uuid,(v_snapshot->>'user_id')::uuid,
      nullif(v_snapshot->>'parent_comment_id','')::uuid,v_snapshot->>'body',
      coalesce(v_snapshot->>'status','active'),coalesce((v_snapshot->>'created_at')::timestamptz,now()),now())
    on conflict (id) do nothing;
  elsif v_bin.source_table in ('profiles','companion_profiles') then
    raise exception 'Profile restoration requires profile-specific verification and is not enabled by this RPC';
  else
    raise exception 'Unsupported restore source';
  end if;

  update public.timemate_personal_recycle_bin set restored_at=now() where id=p_bin_id;
  return v_bin.source_section;
end;
$$;

create or replace function public.timemate_personal_recycle_permanently_delete(p_bin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.timemate_is_owner() then
    raise exception 'Only the protected Owner may permanently delete recycle-bin records';
  end if;
  -- Owner can purge an entry only from the management bin. Personal bins remain private.
  delete from public.timemate_management_recycle_bin where id=p_bin_id;
  if not found then raise exception 'Management recycle item not found'; end if;
  return true;
end;
$$;

revoke all on function public.timemate_personal_recycle_delete(text,uuid,text) from public;
revoke all on function public.timemate_personal_recycle_restore(uuid) from public;
revoke all on function public.timemate_personal_recycle_permanently_delete(uuid) from public;
grant execute on function public.timemate_personal_recycle_delete(text,uuid,text) to authenticated;
grant execute on function public.timemate_personal_recycle_restore(uuid) to authenticated;
grant execute on function public.timemate_personal_recycle_permanently_delete(uuid) to authenticated;

-- Prevent direct client-side deletion of personal bin entries; deletion is Owner-controlled.
drop policy if exists "Users delete own personal recycle bin" on public.timemate_personal_recycle_bin;
drop policy if exists "Admins update management recycle bin entries" on public.timemate_management_recycle_bin;
create policy "Owner updates management recycle bin entries"
  on public.timemate_management_recycle_bin for update to authenticated
  using (public.timemate_is_owner()) with check (public.timemate_is_owner());
