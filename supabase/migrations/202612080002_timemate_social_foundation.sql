-- TimeMate Social Foundation (Point 4 - Step 1)
-- Additive only: public profiles, feed posts, likes, comments and media storage.
-- Run in Supabase SQL Editor. Does not alter or delete existing records.

begin;

create table if not exists public.timemate_social_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text,
  bio text not null default '',
  city text,
  avatar_path text,
  profile_song_title text,
  profile_song_url text,
  is_public boolean not null default true,
  comments_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timemate_social_song_url_length check (
    profile_song_url is null or length(profile_song_url) <= 2048
  )
);

create table if not exists public.timemate_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name_snapshot text not null default 'TimeMate member',
  author_avatar_url_snapshot text,
  body text not null default '',
  media_path text,
  status text not null default 'active'
    check (status in ('active', 'hidden', 'removed')),
  comments_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timemate_posts_body_length check (length(body) <= 5000),
  constraint timemate_posts_content_required check (
    length(trim(body)) > 0 or media_path is not null
  )
);

create index if not exists timemate_posts_feed_idx
  on public.timemate_posts(status, created_at desc);
create index if not exists timemate_posts_author_idx
  on public.timemate_posts(author_id, created_at desc);

create table if not exists public.timemate_post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.timemate_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create index if not exists timemate_post_likes_post_idx
  on public.timemate_post_likes(post_id);

create table if not exists public.timemate_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.timemate_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_comment_id uuid references public.timemate_post_comments(id) on delete cascade,
  body text not null,
  status text not null default 'active'
    check (status in ('active', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timemate_comment_body_length check (
    length(trim(body)) between 1 and 2000
  )
);

create index if not exists timemate_post_comments_post_idx
  on public.timemate_post_comments(post_id, created_at asc);

alter table public.timemate_social_profiles enable row level security;
alter table public.timemate_posts enable row level security;
alter table public.timemate_post_likes enable row level security;
alter table public.timemate_post_comments enable row level security;

drop policy if exists "Social profiles public read" on public.timemate_social_profiles;
create policy "Social profiles public read"
on public.timemate_social_profiles for select
using (is_public = true or auth.uid() = user_id);

drop policy if exists "Social profiles own insert" on public.timemate_social_profiles;
create policy "Social profiles own insert"
on public.timemate_social_profiles for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Social profiles own update" on public.timemate_social_profiles;
create policy "Social profiles own update"
on public.timemate_social_profiles for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Social posts public read" on public.timemate_posts;
create policy "Social posts public read"
on public.timemate_posts for select
using (status = 'active');

drop policy if exists "Social posts own insert" on public.timemate_posts;
create policy "Social posts own insert"
on public.timemate_posts for insert to authenticated
with check (auth.uid() = author_id and status = 'active');

drop policy if exists "Social posts own update" on public.timemate_posts;
create policy "Social posts own update"
on public.timemate_posts for update to authenticated
using (auth.uid() = author_id)
with check (auth.uid() = author_id);

drop policy if exists "Social posts own delete" on public.timemate_posts;
create policy "Social posts own delete"
on public.timemate_posts for delete to authenticated
using (auth.uid() = author_id);

drop policy if exists "Social likes public read" on public.timemate_post_likes;
create policy "Social likes public read"
on public.timemate_post_likes for select
using (true);

drop policy if exists "Social likes own insert" on public.timemate_post_likes;
create policy "Social likes own insert"
on public.timemate_post_likes for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Social likes own delete" on public.timemate_post_likes;
create policy "Social likes own delete"
on public.timemate_post_likes for delete to authenticated
using (auth.uid() = user_id);

drop policy if exists "Social comments public read" on public.timemate_post_comments;
create policy "Social comments public read"
on public.timemate_post_comments for select
using (
  status = 'active'
  and exists (
    select 1 from public.timemate_posts p
    where p.id = post_id and p.status = 'active'
  )
);

drop policy if exists "Social comments own insert" on public.timemate_post_comments;
create policy "Social comments own insert"
on public.timemate_post_comments for insert to authenticated
with check (
  auth.uid() = user_id
  and status = 'active'
  and exists (
    select 1 from public.timemate_posts p
    where p.id = post_id
      and p.status = 'active'
      and p.comments_enabled = true
  )
);

drop policy if exists "Social comments own update" on public.timemate_post_comments;
create policy "Social comments own update"
on public.timemate_post_comments for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Social comments own delete" on public.timemate_post_comments;
create policy "Social comments own delete"
on public.timemate_post_comments for delete to authenticated
using (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('timemate-social-media', 'timemate-social-media', true)
on conflict (id) do nothing;

drop policy if exists "Social media public read" on storage.objects;
create policy "Social media public read"
on storage.objects for select
using (bucket_id = 'timemate-social-media');

drop policy if exists "Social media upload own folder" on storage.objects;
create policy "Social media upload own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'timemate-social-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Social media update own folder" on storage.objects;
create policy "Social media update own folder"
on storage.objects for update to authenticated
using (
  bucket_id = 'timemate-social-media'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'timemate-social-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Social media delete own folder" on storage.objects;
create policy "Social media delete own folder"
on storage.objects for delete to authenticated
using (
  bucket_id = 'timemate-social-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);


-- API role grants; row-level security above remains the access boundary.
grant usage on schema public to anon, authenticated;
grant select on public.timemate_social_profiles,
  public.timemate_posts,
  public.timemate_post_likes,
  public.timemate_post_comments
to anon, authenticated;
grant insert, update, delete on public.timemate_social_profiles,
  public.timemate_posts,
  public.timemate_post_comments
to authenticated;
grant insert, delete on public.timemate_post_likes
to authenticated;

commit;
