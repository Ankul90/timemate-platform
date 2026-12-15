-- Disabled accounts cannot publish, like, comment, or update social profile content.
-- Existing posts by disabled users are hidden from the public feed until re-enabled.
begin;

create or replace function public.timemate_get_public_feed(p_limit integer default 50)
returns table (
  id uuid,
  author_id uuid,
  author_name_snapshot text,
  author_avatar_url_snapshot text,
  body text,
  media_path text,
  status text,
  comments_enabled boolean,
  created_at timestamptz,
  updated_at timestamptz,
  song_title text,
  song_url text,
  song_audio_path text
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
    and exists (
      select 1 from public.timemate_platform_settings ps
      where ps.id = 1
        and coalesce((ps.settings ->> 'public_feed_enabled')::boolean, true) = true
    )
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit,50),50));
$function$;

drop policy if exists "Social posts own insert" on public.timemate_posts;
create policy "Social posts own insert"
  on public.timemate_posts for insert to authenticated
  with check (
    auth.uid() = author_id and status = 'active'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
    and exists (select 1 from public.timemate_platform_settings ps where ps.id=1 and coalesce((ps.settings->>'public_feed_enabled')::boolean,true)=true)
  );

drop policy if exists "Social posts own update" on public.timemate_posts;
create policy "Social posts own update"
  on public.timemate_posts for update to authenticated
  using (
    auth.uid() = author_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  )
  with check (
    auth.uid() = author_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  );

drop policy if exists "Social likes own insert" on public.timemate_post_likes;
create policy "Social likes own insert"
  on public.timemate_post_likes for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
    and exists (select 1 from public.timemate_posts p where p.id = post_id and p.status = 'active')
    and exists (select 1 from public.timemate_platform_settings ps where ps.id=1 and coalesce((ps.settings->>'public_feed_enabled')::boolean,true)=true)
  );

drop policy if exists "Social likes public read" on public.timemate_post_likes;
create policy "Social likes public read"
  on public.timemate_post_likes for select to authenticated
  using (
    exists (select 1 from public.timemate_posts p where p.id = post_id and p.status = 'active')
    and exists (select 1 from public.profiles p where p.id = user_id and p.is_active = true)
    and exists (select 1 from public.timemate_platform_settings ps where ps.id=1 and coalesce((ps.settings->>'public_feed_enabled')::boolean,true)=true)
  );

drop policy if exists "Social comments own insert" on public.timemate_post_comments;
create policy "Social comments own insert"
  on public.timemate_post_comments for insert to authenticated
  with check (
    auth.uid() = user_id and status = 'active'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
    and exists (select 1 from public.timemate_posts p where p.id = post_id and p.status = 'active' and p.comments_enabled = true)
    and exists (select 1 from public.timemate_platform_settings ps where ps.id=1 and coalesce((ps.settings->>'public_feed_enabled')::boolean,true)=true and coalesce((ps.settings->>'comments_enabled')::boolean,true)=true)
  );

drop policy if exists "Social comments public read" on public.timemate_post_comments;
create policy "Social comments public read"
  on public.timemate_post_comments for select to authenticated
  using (
    status = 'active'
    and exists (select 1 from public.timemate_posts p where p.id = post_id and p.status = 'active' and p.comments_enabled = true)
    and exists (select 1 from public.profiles p where p.id = user_id and p.is_active = true)
    and exists (select 1 from public.timemate_platform_settings ps where ps.id=1 and coalesce((ps.settings->>'public_feed_enabled')::boolean,true)=true and coalesce((ps.settings->>'comments_enabled')::boolean,true)=true)
  );

drop policy if exists "Social comments own update" on public.timemate_post_comments;
create policy "Social comments own update"
  on public.timemate_post_comments for update to authenticated
  using (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  )
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  );

drop policy if exists "Social profiles own insert" on public.timemate_social_profiles;
create policy "Social profiles own insert"
  on public.timemate_social_profiles for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  );

drop policy if exists "Social profiles own update" on public.timemate_social_profiles;
create policy "Social profiles own update"
  on public.timemate_social_profiles for update to authenticated
  using (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  )
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  );

commit;