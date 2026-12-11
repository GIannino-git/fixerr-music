-- =============================================================================
-- FIXERR MUSIC: 0400 music and media
-- Visibility: public | free | vip | all_access (has_tier). Anon sees published + public only.
-- =============================================================================

-- Migration helper: one FOR ALL policy for staff holding p_permission.
create or replace function private.add_staff_policy(p_table regclass, p_permission text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format(
    'create policy staff_manage on %s for all to authenticated using ((select public.has_permission(%L))) with check ((select public.has_permission(%L)))',
    p_table, p_permission, p_permission);
end;
$$;

create table public.artists (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name        text not null check (length(name) between 1 and 120),
  bio         text check (bio is null or length(bio) <= 10000),
  image_url   text check (image_url is null or image_url ~ '^(https://|/)'),
  is_primary  boolean not null default false,
  verified    boolean not null default false,
  published   boolean not null default false,
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index artists_one_primary on public.artists (is_primary) where is_primary;

create table public.releases (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title         text not null check (length(title) between 1 and 200),
  type          text not null check (type in ('single', 'album', 'ep', 'remix', 'collaboration', 'production', 'unreleased')),
  artist_id     uuid references public.artists(id) on delete set null,
  artist        text not null check (length(artist) between 1 and 200),  -- display credit (app compatibility)
  featuring     text[] not null default '{}',
  producers     text[] not null default '{}',
  release_date  date not null,
  genre         text check (genre is null or length(genre) <= 80),
  description   text check (description is null or length(description) <= 5000),
  cover_url     text check (cover_url is null or cover_url ~ '^(https://|/)'),
  -- legacy display list kept for app compatibility; canonical per-platform links live in streaming_links
  streaming_links jsonb not null default '[]'::jsonb check (jsonb_typeof(streaming_links) = 'array'),
  youtube_id    text check (youtube_id is null or youtube_id ~ '^[A-Za-z0-9_-]{6,20}$'),
  visibility    text not null default 'public' check (visibility in ('public', 'free', 'vip', 'all_access')),
  published     boolean not null default false,
  is_placeholder boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index releases_published_idx on public.releases (published, visibility, release_date desc);
create index releases_artist_idx on public.releases (artist_id);

create table public.albums (
  id           uuid primary key default gen_random_uuid(),
  release_id   uuid not null unique references public.releases(id) on delete cascade,
  upc          text check (upc is null or upc ~ '^[0-9]{12,13}$'),
  label        text check (label is null or length(label) <= 120),
  total_discs  smallint not null default 1 check (total_discs between 1 and 20),
  liner_notes  text check (liner_notes is null or length(liner_notes) <= 20000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.albums is 'Album/EP-specific metadata extending a release (1:1).';

create table public.tracks (
  id           uuid primary key default gen_random_uuid(),
  release_id   uuid not null references public.releases(id) on delete cascade,
  title        text not null check (length(title) between 1 and 200),
  artist       text check (artist is null or length(artist) <= 200),
  track_number smallint check (track_number is null or track_number between 1 and 999),
  disc_number  smallint not null default 1 check (disc_number between 1 and 20),
  duration_sec integer check (duration_sec is null or duration_sec between 1 and 36000),
  isrc         text check (isrc is null or isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'),
  explicit     boolean not null default false,
  preview_url  text check (preview_url is null or preview_url ~ '^(https://|/)'),
  -- object path in the PRIVATE downloads bucket; never a URL; served via signed URL only
  file_path    text check (file_path is null or (file_path !~ '^/' and file_path !~ '\.\.' and file_path !~ '^https?:')),
  cover_url    text check (cover_url is null or cover_url ~ '^(https://|/)'),
  is_placeholder boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tracks_release_idx on public.tracks (release_id, disc_number, track_number);
create unique index tracks_position_unique on public.tracks (release_id, disc_number, track_number) where track_number is not null;

create table public.track_credits (
  id          uuid primary key default gen_random_uuid(),
  track_id    uuid not null references public.tracks(id) on delete cascade,
  artist_id   uuid references public.artists(id) on delete set null,
  credit_name text not null check (length(credit_name) between 1 and 120),
  role        text not null check (role in ('primary_artist', 'featured_artist', 'producer', 'co_producer', 'writer',
                                            'composer', 'mixing_engineer', 'mastering_engineer', 'recording_engineer', 'other')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (track_id, credit_name, role)
);
create index track_credits_track_idx on public.track_credits (track_id);
create index track_credits_artist_idx on public.track_credits (artist_id);

create table public.playlists (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title       text not null check (length(title) between 1 and 200),
  description text check (description is null or length(description) <= 2000),
  cover_url   text check (cover_url is null or cover_url ~ '^(https://|/)'),
  visibility  text not null default 'public' check (visibility in ('public', 'free', 'vip', 'all_access')),
  published   boolean not null default false,
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.playlists is 'Editorial playlists curated by staff (no user-generated playlists).';

create table public.playlist_tracks (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  track_id    uuid not null references public.tracks(id) on delete cascade,
  position    integer not null check (position >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (playlist_id, track_id),
  unique (playlist_id, position) deferrable initially deferred
);
create index playlist_tracks_track_idx on public.playlist_tracks (track_id);

create table public.videos (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title         text not null check (length(title) between 1 and 200),
  category      text not null check (category in ('official', 'live', 'studio', 'bts', 'interview', 'exclusive')),
  release_id    uuid references public.releases(id) on delete set null,
  youtube_id    text check (youtube_id is null or youtube_id ~ '^[A-Za-z0-9_-]{6,20}$'),
  video_url     text check (video_url is null or video_url ~ '^(https://|/)'),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~ '^(https://|/)'),
  published_at  date not null default current_date,
  description   text check (description is null or length(description) <= 5000),
  visibility    text not null default 'public' check (visibility in ('public', 'free', 'vip', 'all_access')),
  published     boolean not null default false,
  is_placeholder boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint videos_has_source check (youtube_id is not null or video_url is not null or not published)
);
create index videos_published_idx on public.videos (published, visibility, published_at desc);
create index videos_release_idx on public.videos (release_id);

create table public.media_assets (
  id            uuid primary key default gen_random_uuid(),
  bucket        text not null check (bucket in ('public-media', 'member-media', 'downloads', 'private-uploads')),
  path          text not null check (path !~ '^/' and path !~ '\.\.' and length(path) <= 500),
  mime_type     text not null check (mime_type ~ '^[a-z]+/[a-z0-9.+-]+$'),
  size_bytes    bigint not null check (size_bytes > 0),
  width         integer check (width is null or width > 0),
  height        integer check (height is null or height > 0),
  duration_sec  integer check (duration_sec is null or duration_sec > 0),
  alt_text      text check (alt_text is null or length(alt_text) <= 300),
  caption       text check (caption is null or length(caption) <= 1000),
  credit        text check (credit is null or length(credit) <= 200),
  depicts_people boolean not null default false,
  model_release_on_file boolean not null default false,
  photographer_release_on_file boolean not null default false,
  rights_status text not null default 'pending' check (rights_status in ('pending', 'cleared', 'restricted')),
  uploaded_by   uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (bucket, path),
  -- CLAUDE.md: photos of people need model + photographer releases before publication
  constraint media_assets_people_release check (
    rights_status <> 'cleared' or not depicts_people or (model_release_on_file and photographer_release_on_file))
);
create index media_assets_uploaded_by_idx on public.media_assets (uploaded_by);
create index media_assets_bucket_idx on public.media_assets (bucket, rights_status);

create table public.streaming_links (
  id          uuid primary key default gen_random_uuid(),
  release_id  uuid references public.releases(id) on delete cascade,
  track_id    uuid references public.tracks(id) on delete cascade,
  artist_id   uuid references public.artists(id) on delete cascade,
  platform    text not null check (platform in ('spotify', 'apple_music', 'youtube', 'youtube_music', 'soundcloud',
                                                'deezer', 'tidal', 'amazon_music', 'audiomack', 'boomplay', 'instagram', 'tiktok', 'other')),
  url         text not null check (url ~ '^https://' and length(url) <= 500),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint streaming_links_one_parent check (num_nonnulls(release_id, track_id, artist_id) = 1)
);
create index streaming_links_release_idx on public.streaming_links (release_id);
create index streaming_links_track_idx on public.streaming_links (track_id);
create index streaming_links_artist_idx on public.streaming_links (artist_id);

-- RLS --------------------------------------------------------------------------
alter table public.artists enable row level security;
alter table public.releases enable row level security;
alter table public.albums enable row level security;
alter table public.tracks enable row level security;
alter table public.track_credits enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.videos enable row level security;
alter table public.media_assets enable row level security;
alter table public.streaming_links enable row level security;

create policy public_read on public.artists for select to anon, authenticated using (published);
create policy public_read on public.releases for select to anon, authenticated
  using (published and (visibility = 'public' or public.has_tier(visibility)));
-- children inherit the parent's visibility because the sub-select runs under the caller's RLS
create policy public_read on public.albums for select to anon, authenticated
  using (exists (select 1 from public.releases r where r.id = albums.release_id));
create policy public_read on public.tracks for select to anon, authenticated
  using (exists (select 1 from public.releases r where r.id = tracks.release_id));
create policy public_read on public.track_credits for select to anon, authenticated
  using (exists (select 1 from public.tracks t where t.id = track_credits.track_id));
create policy public_read on public.playlists for select to anon, authenticated
  using (published and (visibility = 'public' or public.has_tier(visibility)));
create policy public_read on public.playlist_tracks for select to anon, authenticated
  using (exists (select 1 from public.playlists p where p.id = playlist_tracks.playlist_id)
         and exists (select 1 from public.tracks t where t.id = playlist_tracks.track_id));
create policy public_read on public.videos for select to anon, authenticated
  using (published and (visibility = 'public' or public.has_tier(visibility)));
create policy public_read on public.media_assets for select to anon, authenticated
  using (bucket = 'public-media' and rights_status = 'cleared');
create policy public_read on public.streaming_links for select to anon, authenticated
  using (
    (streaming_links.release_id is not null and exists (select 1 from public.releases r where r.id = streaming_links.release_id))
    or (streaming_links.track_id is not null and exists (select 1 from public.tracks t where t.id = streaming_links.track_id))
    or (streaming_links.artist_id is not null and exists (select 1 from public.artists a where a.id = streaming_links.artist_id)));

select private.add_staff_policy('public.artists', 'music.manage');
select private.add_staff_policy('public.releases', 'music.manage');
select private.add_staff_policy('public.albums', 'music.manage');
select private.add_staff_policy('public.tracks', 'music.manage');
select private.add_staff_policy('public.track_credits', 'music.manage');
select private.add_staff_policy('public.playlists', 'music.manage');
select private.add_staff_policy('public.playlist_tracks', 'music.manage');
select private.add_staff_policy('public.streaming_links', 'music.manage');
select private.add_staff_policy('public.videos', 'videos.manage');
select private.add_staff_policy('public.media_assets', 'media.manage');

select private.attach_standard_triggers(t) from unnest(array[
  'public.artists', 'public.releases', 'public.albums', 'public.tracks', 'public.track_credits', 'public.playlists',
  'public.playlist_tracks', 'public.videos', 'public.media_assets', 'public.streaming_links'
]::regclass[]) t;
