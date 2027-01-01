-- Unified TimeMate recycle-bin hardening: separate scopes, owner-only purge, recoverable account archive.
-- Financial and booking tables are intentionally untouched.
create or replace function public.timemate_owner_permanently_delete_personal(p_bin_id uuid)
returns boolean language plpgsql security definer set search_path=public,auth
as $$
begin
 if auth.uid() is null or not public.timemate_is_owner() then raise exception 'Only the protected Owner may permanently delete recycle-bin records'; end if;
 delete from public.timemate_personal_recycle_bin where id=p_bin_id and restored_at is null and permanently_deleted_at is null;
 if not found then raise exception 'Personal recycle item not found or already restored'; end if;
 return true;
end $$;

create or replace function public.timemate_management_recycle_permanently_delete(p_bin_id uuid)
returns boolean language plpgsql security definer set search_path=public,auth
as $$
begin
 if auth.uid() is null or not public.timemate_is_owner() then raise exception 'Only the protected Owner may permanently delete management records'; end if;
 update public.timemate_management_recycle_bin set permanently_deleted_at=now()
 where id=p_bin_id and restored_at is null and permanently_deleted_at is null;
 if not found then raise exception 'Management recycle item not found or already restored'; end if;
 return true;
end $$;

create or replace function public.timemate_management_archive_account(p_user_id uuid)
returns uuid language plpgsql security definer set search_path=public,auth
as $$
declare v_profile public.profiles%rowtype; v_bin uuid;
begin
 if auth.uid() is null or not public.timemate_is_admin() then raise exception 'Admin permission required'; end if;
 if p_user_id=auth.uid() then raise exception 'You cannot archive the account currently in use'; end if;
 if exists(select 1 from public.timemate_admins where user_id=p_user_id) then raise exception 'Protected admin accounts cannot be archived'; end if;
 select * into v_profile from public.profiles where id=p_user_id for update;
 if not found then raise exception 'Account profile not found'; end if;
 if exists(select 1 from public.timemate_management_recycle_bin where source_table='profiles' and source_record_id=p_user_id and restored_at is null and permanently_deleted_at is null) then
   raise exception 'Account is already in the Management Recycle Bin';
 end if;
 insert into public.timemate_management_recycle_bin(deleted_by,source_table,source_record_id,source_section,management_metadata)
 values(auth.uid(),'profiles',p_user_id,'accounts',to_jsonb(v_profile)) returning id into v_bin;
 update public.profiles set is_active=false,disabled_at=now(),disabled_by=auth.uid(),disabled_reason='Archived by Owner; recoverable in Management Recycle Bin',updated_at=now()
 where id=p_user_id;
 return v_bin;
end $$;

create or replace function public.timemate_management_restore(p_bin_id uuid)
returns text language plpgsql security definer set search_path=public,auth
as $$
declare v_bin public.timemate_management_recycle_bin%rowtype; v jsonb; v_count integer;
begin
 if auth.uid() is null or not public.timemate_is_admin() then raise exception 'Admin permission required'; end if;
 select * into v_bin from public.timemate_management_recycle_bin
 where id=p_bin_id and restored_at is null and permanently_deleted_at is null for update;
 if not found then raise exception 'Management recycle item not found'; end if;
 v:=v_bin.management_metadata;
 if v_bin.source_table='profiles' then
   update public.profiles set is_active=coalesce((v->>'is_active')::boolean,true),
     disabled_at=null,disabled_by=null,disabled_reason=null,updated_at=now()
   where id=v_bin.source_record_id;
   get diagnostics v_count=row_count;
   if v_count=0 then raise exception 'Account profile is unavailable; Auth identity has not been deleted'; end if;
 elsif v_bin.source_table='companion_profiles' then
   insert into public.companion_profiles(id,user_id,bio,city,hourly_rate,activities,status,is_available,created_at,profile_photo_path,verification_status,verification_submitted_at,verified_at,verified_by,updated_at,country_code,region,currency_code,timezone)
   values(v_bin.source_record_id,(v->>'user_id')::uuid,coalesce(v->>'bio',''),v->>'city',nullif(v->>'hourly_rate','')::numeric,
   coalesce(array(select jsonb_array_elements_text(coalesce(v->'activities','[]'::jsonb))),array[]::text[]),coalesce(v->>'status','pending'),
   coalesce((v->>'is_available')::boolean,false),coalesce(nullif(v->>'created_at','')::timestamptz,now()),v->>'profile_photo_path',
   coalesce(v->>'verification_status','unverified'),nullif(v->>'verification_submitted_at','')::timestamptz,nullif(v->>'verified_at','')::timestamptz,
   nullif(v->>'verified_by','')::uuid,now(),coalesce(v->>'country_code','IN'),v->>'region',coalesce(v->>'currency_code','INR'),coalesce(v->>'timezone','Asia/Kolkata'))
   on conflict(id) do nothing;
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Application already exists; restore cancelled'; end if;
 elsif v_bin.source_table='timemate_posts' then
   update public.timemate_posts set status=coalesce(v->>'status','active'),updated_at=now() where id=v_bin.source_record_id and status='deleted';
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Post cannot be restored'; end if;
 elsif v_bin.source_table='timemate_post_comments' then
   update public.timemate_post_comments set status=coalesce(v->>'status','active'),updated_at=now() where id=v_bin.source_record_id and status='deleted';
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Comment cannot be restored'; end if;
 else raise exception 'Unsupported management restore source: %',v_bin.source_table;
 end if;
 update public.timemate_management_recycle_bin set restored_at=now() where id=p_bin_id;
 return v_bin.source_section;
end $$;

revoke all on function public.timemate_owner_permanently_delete_personal(uuid) from public;
revoke all on function public.timemate_management_recycle_permanently_delete(uuid) from public;
revoke all on function public.timemate_management_archive_account(uuid) from public;
grant execute on function public.timemate_owner_permanently_delete_personal(uuid) to authenticated;
grant execute on function public.timemate_management_recycle_permanently_delete(uuid) to authenticated;
grant execute on function public.timemate_management_archive_account(uuid) to authenticated;
