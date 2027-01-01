-- Recycle Bin restore hardening: keep personal ownership and management scope separate.
-- This migration mirrors the live database repair applied on 2027-01-01.
create or replace function public.timemate_personal_recycle_restore(p_bin_id uuid)
returns text language plpgsql security definer set search_path=public,auth
as $$
declare v_uid uuid:=auth.uid(); v_bin public.timemate_personal_recycle_bin%rowtype; v jsonb; v_count int;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select * into v_bin from public.timemate_personal_recycle_bin
 where id=p_bin_id and owner_id=v_uid and restored_at is null and permanently_deleted_at is null and expires_at>now()
 for update;
 if not found then raise exception 'Recycle item not found, expired, or not owned by current user'; end if;
 v:=v_bin.record_snapshot;
 if v_bin.source_table='messages' then
   if not exists(select 1 from public.conversations c where c.id=(v->>'conversation_id')::uuid and v_uid in(c.participant_a,c.participant_b)) then raise exception 'Chat access denied'; end if;
   delete from public.message_hidden_for_me where message_id=v_bin.source_record_id and user_id=v_uid;
 elsif v_bin.source_table='timemate_posts' then
   insert into public.timemate_posts(id,author_id,author_name_snapshot,author_avatar_url_snapshot,body,media_path,status,comments_enabled,created_at,updated_at,song_title,song_url,song_audio_path)
   values((v->>'id')::uuid,(v->>'author_id')::uuid,v->>'author_name_snapshot',v->>'author_avatar_url_snapshot',coalesce(v->>'body',''),v->>'media_path',coalesce(v->>'status','active'),coalesce((v->>'comments_enabled')::boolean,true),coalesce((v->>'created_at')::timestamptz,now()),now(),v->>'song_title',v->>'song_url',v->>'song_audio_path') on conflict(id) do nothing;
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Post already exists; restore cancelled'; end if;
 elsif v_bin.source_table='timemate_post_comments' then
   insert into public.timemate_post_comments(id,post_id,user_id,parent_comment_id,body,status,created_at,updated_at)
   values((v->>'id')::uuid,(v->>'post_id')::uuid,(v->>'user_id')::uuid,nullif(v->>'parent_comment_id','')::uuid,v->>'body',coalesce(v->>'status','active'),coalesce((v->>'created_at')::timestamptz,now()),now()) on conflict(id) do nothing;
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Comment already exists; restore cancelled'; end if;
 elsif v_bin.source_table='companion_profiles' then
   if (v->>'user_id')::uuid<>v_uid then raise exception 'Application ownership mismatch'; end if;
   insert into public.companion_profiles(id,user_id,bio,city,hourly_rate,activities,status,is_available,created_at,profile_photo_path,verification_status,verification_submitted_at,verified_at,verified_by,updated_at,country_code,region,currency_code,timezone)
   values((v->>'id')::uuid,(v->>'user_id')::uuid,coalesce(v->>'bio',''),v->>'city',(v->>'hourly_rate')::numeric,coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(v->'activities','[]'::jsonb)) x),array[]::text[]),coalesce(v->>'status','pending'),coalesce((v->>'is_available')::boolean,false),coalesce((v->>'created_at')::timestamptz,now()),v->>'profile_photo_path',coalesce(v->>'verification_status','unverified'),nullif(v->>'verification_submitted_at','')::timestamptz,nullif(v->>'verified_at','')::timestamptz,nullif(v->>'verified_by','')::uuid,now(),coalesce(v->>'country_code','IN'),v->>'region',coalesce(v->>'currency_code','INR'),coalesce(v->>'timezone','Asia/Kolkata')) on conflict(id) do nothing;
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Application already exists; restore cancelled'; end if;
 elsif v_bin.source_table='profiles' then raise exception 'Profile deletion must use protected account recovery flow';
 else raise exception 'Unsupported restore source';
 end if;
 update public.timemate_personal_recycle_bin set restored_at=now() where id=p_bin_id;
 return v_bin.source_section;
end $$;

create or replace function public.timemate_management_restore(p_bin_id uuid)
returns text language plpgsql security definer set search_path=public,auth
as $$
declare v_bin public.timemate_management_recycle_bin%rowtype; v jsonb; v_count int;
begin
 if auth.uid() is null or not public.timemate_is_admin() then raise exception 'Admin permission required'; end if;
 select * into v_bin from public.timemate_management_recycle_bin where id=p_bin_id and restored_at is null and permanently_deleted_at is null for update;
 if not found then raise exception 'Management recycle item not found'; end if;
 v:=v_bin.management_metadata;
 if v_bin.source_table='companion_profiles' then
   insert into public.companion_profiles(id,user_id,bio,city,hourly_rate,activities,status,is_available,created_at,profile_photo_path,verification_status,verification_submitted_at,verified_at,verified_by,updated_at,country_code,region,currency_code,timezone)
   values(v_bin.source_record_id,(v->>'user_id')::uuid,coalesce(v->>'bio',''),v->>'city',(v->>'hourly_rate')::numeric,coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(v->'activities','[]'::jsonb)) x),array[]::text[]),coalesce(v->>'status','pending'),coalesce((v->>'is_available')::boolean,false),coalesce((v->>'created_at')::timestamptz,now()),v->>'profile_photo_path',coalesce(v->>'verification_status','unverified'),nullif(v->>'verification_submitted_at','')::timestamptz,nullif(v->>'verified_at','')::timestamptz,nullif(v->>'verified_by','')::uuid,now(),coalesce(v->>'country_code','IN'),v->>'region',coalesce(v->>'currency_code','INR'),coalesce(v->>'timezone','Asia/Kolkata')) on conflict(id) do nothing;
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Application already exists; restore cancelled'; end if;
 elsif v_bin.source_table='timemate_posts' then
   update public.timemate_posts set status=coalesce(v->>'status','active'),updated_at=now() where id=v_bin.source_record_id and status='deleted';
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Post cannot be restored'; end if;
 elsif v_bin.source_table='timemate_post_comments' then
   update public.timemate_post_comments set status=coalesce(v->>'status','active'),updated_at=now() where id=v_bin.source_record_id and status='deleted';
   get diagnostics v_count=row_count; if v_count=0 then raise exception 'Comment cannot be restored'; end if;
 else raise exception 'This management record type does not support restore';
 end if;
 update public.timemate_management_recycle_bin set restored_at=now() where id=p_bin_id;
 return v_bin.source_section;
end $$;
