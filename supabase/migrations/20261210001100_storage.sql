-- =============================================================================
-- FIXERR MUSIC: 1100 storage buckets and object policies
-- public-media    public read (CDN URLs), staff write (media.manage)
-- member-media    PRIVATE. No client read policy: served only by short-lived signed URLs
--                 created server-side after the entitlement check.
-- downloads       PRIVATE. No client read policy: signed URLs after ownership + payment check.
-- private-uploads PRIVATE. Staff only (contracts, riders, releases forms).
-- Size limits are capped by the project-wide storage limit (50 MiB locally; raise
-- both together in production if larger video/WAV deliverables are needed).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-media', 'public-media', true, 20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'audio/mpeg', 'video/mp4']),
  ('member-media', 'member-media', false, 52428800,
    array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4', 'video/mp4', 'application/pdf']),
  ('downloads', 'downloads', false, 52428800,
    array['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/flac', 'application/zip', 'application/pdf']),
  ('private-uploads', 'private-uploads', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- public-media: anyone may read (bucket is public); writes need media.manage
create policy "public-media read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'public-media');
create policy "public-media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (select public.has_permission('media.manage')));
create policy "public-media update" on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and (select public.has_permission('media.manage')))
  with check (bucket_id = 'public-media' and (select public.has_permission('media.manage')));
create policy "public-media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (select public.has_permission('media.manage')));

-- member-media: staff with memberships.manage manage files; members never read directly
create policy "member-media staff read" on storage.objects for select to authenticated
  using (bucket_id = 'member-media' and (select public.has_permission('memberships.manage')));
create policy "member-media staff insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-media' and (select public.has_permission('memberships.manage')));
create policy "member-media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'member-media' and (select public.has_permission('memberships.manage')))
  with check (bucket_id = 'member-media' and (select public.has_permission('memberships.manage')));
create policy "member-media staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'member-media' and (select public.has_permission('memberships.manage')));

-- downloads: deliverables uploaded by music.manage (beats, tracks) or store.manage (digital products)
create policy "downloads staff read" on storage.objects for select to authenticated
  using (bucket_id = 'downloads' and ((select public.has_permission('music.manage')) or (select public.has_permission('store.manage'))));
create policy "downloads staff insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'downloads' and ((select public.has_permission('music.manage')) or (select public.has_permission('store.manage'))));
create policy "downloads staff update" on storage.objects for update to authenticated
  using (bucket_id = 'downloads' and ((select public.has_permission('music.manage')) or (select public.has_permission('store.manage'))))
  with check (bucket_id = 'downloads' and ((select public.has_permission('music.manage')) or (select public.has_permission('store.manage'))));
create policy "downloads staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'downloads' and ((select public.has_permission('music.manage')) or (select public.has_permission('store.manage'))));

-- private-uploads: any staff member (aal2, active)
create policy "private-uploads staff read" on storage.objects for select to authenticated
  using (bucket_id = 'private-uploads' and (select public.is_staff()));
create policy "private-uploads staff insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'private-uploads' and (select public.is_staff()));
create policy "private-uploads staff update" on storage.objects for update to authenticated
  using (bucket_id = 'private-uploads' and (select public.is_staff()))
  with check (bucket_id = 'private-uploads' and (select public.is_staff()));
create policy "private-uploads staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'private-uploads' and (select public.has_permission('media.manage')));
