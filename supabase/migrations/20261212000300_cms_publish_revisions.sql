-- =============================================================================
-- FIXERR MUSIC: 20261212000300 CMS: page publish model, settings keys, revisions (Phase C, WP1)
--
-- pages
--   status draft|published (default draft), publish_at (embargo), published_at,
--   published_snapshot (page + visible sections, frozen at publish time), published_by.
--   Staff edit the live columns and page_sections freely (the draft); visitors only ever
--   see published_snapshot, through published_page() / published_pages().
--   Anonymous and customer row access to pages and page_sections is removed, because
--   row-level security cannot hide draft columns of a published row from them.
--   status / published / published_* change only through publish_page() / unpublish_page().
--   The legacy boolean "published" is kept and always equals (status = 'published').
--
-- website_settings
--   is_public now comes from public.website_setting_is_public(key) (single allow-list).
--   New keys: media, general, branding, locale, maintenance, privacy, announcements, footer.
--   Public: maintenance, announcements, footer, media, branding, locale, privacy.
--   Staff-only: general (default deny; put visitor-facing values in branding/locale).
--   Public keys may not contain secret-like JSON keys (token, secret, password, api key, ...).
--
-- content_revisions + restore_revision()
--   AFTER INSERT/UPDATE triggers on pages, page_sections, navigation_items and CMS keys of
--   website_settings. Last 50 revisions per item; no update/delete by anyone.
-- Forward-only. Owner: database-architect.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- pages: publish model
-- -----------------------------------------------------------------------------
alter table public.pages
  add column status text not null default 'draft' check (status in ('draft', 'published')),
  add column publish_at timestamptz,
  add column published_snapshot jsonb check (published_snapshot is null or jsonb_typeof(published_snapshot) = 'object'),
  add column published_by uuid references public.profiles(id) on delete set null;
create index pages_published_by_idx on public.pages (published_by);
create index pages_status_idx on public.pages (status, publish_at);
comment on column public.pages.published_snapshot is 'Frozen copy of the page and its visible sections at publish time. The only content visitors see.';

-- Snapshot of a page as visitors will see it.
create or replace function private.page_snapshot(p_page public.pages)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_page.id, 'slug', p_page.slug, 'title', p_page.title, 'locale', p_page.locale, 'seo', p_page.seo,
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'content', s.content, 'sort_order', s.sort_order)
                       order by s.sort_order, s.id)
        from public.page_sections s
       where s.page_id = p_page.id and s.visible and s.deleted_at is null), '[]'::jsonb));
$$;

create or replace function private.pages_publish_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_rpc boolean := coalesce(current_setting('fixerr.page_publish', true), '') = 'on';
begin
  if current_user in ('authenticated', 'anon') and not v_rpc then
    if tg_op = 'INSERT' and (new.status <> 'draft' or new.published or new.published_snapshot is not null
                             or new.published_at is not null or new.published_by is not null) then
      raise exception 'page_publish_protected: new pages start as drafts; use publish_page()' using errcode = 'insufficient_privilege';
    elsif tg_op = 'UPDATE' and (new.status is distinct from old.status or new.published is distinct from old.published
          or new.published_snapshot is distinct from old.published_snapshot or new.published_at is distinct from old.published_at
          or new.published_by is distinct from old.published_by) then
      raise exception 'page_publish_protected: use publish_page() / unpublish_page()' using errcode = 'insufficient_privilege';
    end if;
  end if;
  -- keep the legacy boolean and the status in step (the legacy column wins only for direct
  -- service-role / owner writes that set it without touching status, e.g. the dev seed)
  if tg_op = 'INSERT' then
    if new.published and new.status = 'draft' then new.status := 'published'; end if;
  elsif new.status is not distinct from old.status and new.published is distinct from old.published then
    new.status := case when new.published then 'published' else 'draft' end;
  end if;
  new.published := (new.status = 'published');
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, now());
    if new.published_snapshot is null then new.published_snapshot := private.page_snapshot(new); end if;
  end if;
  return new;
end;
$$;
-- named so it fires before trg_block_placeholder_publish (alphabetical order), which then sees the synced columns
create trigger trg_a_pages_publish_guard before insert or update on public.pages
  for each row execute function private.pages_publish_guard();

-- existing rows: published pages become status 'published' with a snapshot
update public.pages set status = 'published' where published and status = 'draft';
alter table public.pages add constraint pages_status_published check (published = (status = 'published'));
alter table public.pages add constraint pages_published_snapshot check (status = 'draft' or published_snapshot is not null);

create or replace function public.publish_page(p_id uuid, p_publish_at timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  pg public.pages%rowtype;
begin
  if not public.has_permission('content.manage') then
    raise exception 'forbidden: content.manage required' using errcode = 'insufficient_privilege';
  end if;
  select * into pg from public.pages where id = p_id and deleted_at is null for update;
  if pg.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform set_config('fixerr.page_publish', 'on', true);
  update public.pages
     set status = 'published', published_at = now(), published_by = auth.uid(), publish_at = p_publish_at,
         published_snapshot = private.page_snapshot(pg)
   where id = p_id;  -- placeholder guard still applies
  perform set_config('fixerr.page_publish', '', true);
  perform private.audit(auth.uid(), 'page.published', 'pages', p_id::text,
    jsonb_build_object('slug', pg.slug, 'publish_at', p_publish_at));
  return jsonb_build_object('id', p_id, 'status', 'published', 'publish_at', p_publish_at);
end;
$$;

create or replace function public.unpublish_page(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
begin
  if not public.has_permission('content.manage') then
    raise exception 'forbidden: content.manage required' using errcode = 'insufficient_privilege';
  end if;
  select slug into v_slug from public.pages where id = p_id for update;
  if v_slug is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform set_config('fixerr.page_publish', 'on', true);
  update public.pages set status = 'draft', published_snapshot = null, published_at = null, published_by = null, publish_at = null
   where id = p_id;
  perform set_config('fixerr.page_publish', '', true);
  perform private.audit(auth.uid(), 'page.unpublished', 'pages', p_id::text, jsonb_build_object('slug', v_slug));
  return jsonb_build_object('id', p_id, 'status', 'draft');
end;
$$;

-- Visitor read path: published, not deleted, embargo passed. Snapshot only.
create or replace function public.published_page(p_slug text, p_locale text default 'en')
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select p.published_snapshot || jsonb_build_object('published_at', p.published_at)
    from public.pages p
   where p.slug = p_slug and p.locale = coalesce(p_locale, 'en') and p.status = 'published'
     and p.deleted_at is null and (p.publish_at is null or p.publish_at <= now())
   limit 1;
$$;

create or replace function public.published_pages()
returns table (slug text, locale text, title text, published_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.slug, p.locale, p.published_snapshot ->> 'title', p.published_at
    from public.pages p
   where p.status = 'published' and p.deleted_at is null and (p.publish_at is null or p.publish_at <= now())
   order by p.slug, p.locale;
$$;

-- Visitors no longer read the draft tables directly.
drop policy public_read on public.pages;
drop policy public_read on public.page_sections;
revoke all on public.pages, public.page_sections from anon;

revoke execute on function public.publish_page(uuid, timestamptz), public.unpublish_page(uuid) from public, anon;
grant execute on function public.publish_page(uuid, timestamptz), public.unpublish_page(uuid) to authenticated;
revoke execute on function public.published_page(text, text), public.published_pages() from public;
grant execute on function public.published_page(text, text), public.published_pages() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- website_settings: one allow-list for public keys, new keys, secret guard
-- -----------------------------------------------------------------------------
create or replace function public.website_setting_is_public(p_key text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_key in ('artistName', 'brandName', 'heroHeadline', 'heroSubheadline', 'shortBio', 'managementEmail', 'bookingEmail',
                   'whatsapp', 'baseCountry', 'socials', 'instagramPostUrls', 'latestVideoYoutubeId', 'features', 'currency',
                   'epk', 'shipping', 'media', 'seo',
                   -- Phase C
                   'maintenance', 'announcements', 'footer', 'branding', 'locale', 'privacy')
      or p_key like 'page:%';
$$;
comment on function public.website_setting_is_public(text) is 'Allow-list of website_settings keys readable by anon. Changing it needs a migration that also re-runs ALTER COLUMN is_public SET EXPRESSION to recompute stored values.';
grant execute on function public.website_setting_is_public(text) to anon, authenticated, service_role;

alter table public.website_settings alter column is_public set expression as (public.website_setting_is_public(key));

create or replace function public.website_setting_permission(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_key = 'features' then 'modules.manage'
    when p_key = 'seo' then 'seo.manage'
    when p_key like 'page:%' or p_key in ('heroHeadline', 'heroSubheadline', 'shortBio', 'epk', 'instagramPostUrls',
                                          'latestVideoYoutubeId', 'announcements', 'footer')
      then 'content.manage'
    when p_key in ('artistName', 'brandName', 'socials', 'managementEmail', 'bookingEmail', 'whatsapp', 'baseCountry',
                   'media', 'branding')
      then 'branding.manage'
    -- general, locale, maintenance, privacy, currency, shipping, payment/integration keys, anything new
    else 'settings.manage'
  end;
$$;

-- Defence in depth: a publicly readable key must never carry credential-like fields.
create or replace function private.website_settings_public_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.website_setting_is_public(new.key)
     and new.value::text ~* '"[^"]*(secret|token|passw|api_?key|private_?key|credential)[^"]*"\s*:' then
    raise exception 'public_setting_secret: key % is publicly readable and may not contain credential-like fields', new.key
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger trg_website_settings_public_guard before insert or update on public.website_settings
  for each row execute function private.website_settings_public_guard();

-- -----------------------------------------------------------------------------
-- content_revisions
-- -----------------------------------------------------------------------------
create table public.content_revisions (
  id         uuid primary key default gen_random_uuid(),
  entity     text not null check (entity in ('pages', 'page_sections', 'navigation_items', 'website_settings')),
  entity_id  text not null check (length(entity_id) between 1 and 200),  -- uuid, or the settings key
  version    integer not null check (version >= 1),
  snapshot   jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  note       text check (note is null or length(note) <= 500),
  unique (entity, entity_id, version)
);
comment on table public.content_revisions is 'CMS history. Written by triggers only; last 50 per item; no update or delete.';
create index content_revisions_created_by_idx on public.content_revisions (created_by);
create index content_revisions_item_idx on public.content_revisions (entity, entity_id, version desc);

create or replace function private.is_cms_setting_key(p_key text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_key like 'page:%' or p_key like 'hero%'
      or p_key in ('shortBio', 'announcements', 'footer', 'media', 'epk', 'seo');
$$;

-- permission needed to read / restore revisions of one item
create or replace function public.content_revision_permission(p_entity text, p_entity_id text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_entity = 'website_settings' then public.website_setting_permission(p_entity_id) else 'content.manage' end;
$$;
grant execute on function public.content_revision_permission(text, text) to authenticated;

create or replace function private.content_revisions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('fixerr.revision_prune', true), '') = 'on' then
    return old;
  end if;
  raise exception 'content_revisions is append-only (% refused)', tg_op using errcode = 'insufficient_privilege';
end;
$$;
create trigger trg_content_revisions_guard before update or delete on public.content_revisions
  for each row execute function private.content_revisions_guard();
create trigger trg_content_revisions_no_truncate before truncate on public.content_revisions
  for each statement execute function private.content_revisions_guard();

-- Revision writer. Skips no-op updates; prunes to the last 50.
create or replace function private.record_content_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entity text := tg_table_name;
  v_id text;
  v_snap jsonb;
  v_old jsonb;
  v_ver int;
  v_strip text[] := array['created_at', 'updated_at', 'deleted_at', 'status', 'published', 'published_at', 'publish_at',
                          'published_snapshot', 'published_by', 'updated_by', 'is_public'];
begin
  if v_entity = 'website_settings' then
    if not private.is_cms_setting_key(new.key) then return new; end if;
    v_id := new.key;
    v_snap := jsonb_build_object('key', new.key, 'value', new.value);
    if tg_op = 'UPDATE' then v_old := jsonb_build_object('key', old.key, 'value', old.value); end if;
  else
    v_id := (to_jsonb(new) ->> 'id');
    v_snap := to_jsonb(new) - v_strip;
    if tg_op = 'UPDATE' then v_old := to_jsonb(old) - v_strip; end if;
  end if;
  if tg_op = 'UPDATE' and v_snap = v_old then return new; end if;

  perform pg_catalog.pg_advisory_xact_lock(hashtext('fixerr.revision:' || v_entity || ':' || v_id));
  select coalesce(max(version), 0) + 1 into v_ver from public.content_revisions where entity = v_entity and entity_id = v_id;
  insert into public.content_revisions (entity, entity_id, version, snapshot, created_by, note)
  values (v_entity, v_id, v_ver, v_snap,
          (select p.id from public.profiles p where p.id = auth.uid()),
          nullif(left(current_setting('fixerr.revision_note', true), 500), ''));
  if v_ver > 50 then
    perform set_config('fixerr.revision_prune', 'on', true);
    delete from public.content_revisions where entity = v_entity and entity_id = v_id and version <= v_ver - 50;
    perform set_config('fixerr.revision_prune', '', true);
  end if;
  return new;
end;
$$;

-- existing rows get revision 1 (baseline), then the triggers take over
insert into public.content_revisions (entity, entity_id, version, snapshot, note)
select 'pages', p.id::text, 1, to_jsonb(p) - array['created_at', 'updated_at', 'deleted_at', 'status', 'published', 'published_at',
       'publish_at', 'published_snapshot', 'published_by'], 'baseline' from public.pages p;
insert into public.content_revisions (entity, entity_id, version, snapshot, note)
select 'page_sections', s.id::text, 1, to_jsonb(s) - array['created_at', 'updated_at', 'deleted_at'], 'baseline' from public.page_sections s;
insert into public.content_revisions (entity, entity_id, version, snapshot, note)
select 'navigation_items', n.id::text, 1, to_jsonb(n) - array['created_at', 'updated_at'], 'baseline' from public.navigation_items n;
insert into public.content_revisions (entity, entity_id, version, snapshot, note)
select 'website_settings', w.key, 1, jsonb_build_object('key', w.key, 'value', w.value), 'baseline'
  from public.website_settings w where private.is_cms_setting_key(w.key);

create trigger trg_z_content_revision after insert or update on public.pages
  for each row execute function private.record_content_revision();
create trigger trg_z_content_revision after insert or update on public.page_sections
  for each row execute function private.record_content_revision();
create trigger trg_z_content_revision after insert or update on public.navigation_items
  for each row execute function private.record_content_revision();
create trigger trg_z_content_revision after insert or update on public.website_settings
  for each row execute function private.record_content_revision();

alter table public.content_revisions enable row level security;
create policy content_revisions_select_staff on public.content_revisions for select to authenticated
  using (public.has_permission(public.content_revision_permission(entity, entity_id)));
revoke all on public.content_revisions from anon;
revoke insert, update, delete, truncate on public.content_revisions from authenticated, service_role;
grant select on public.content_revisions to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- restore_revision: writes the stored snapshot back as a NEW revision (history is kept).
-- Pages restore content columns only; publication stays a separate publish_page() step.
-- -----------------------------------------------------------------------------
create or replace function public.restore_revision(p_entity text, p_entity_id text, p_version integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rv public.content_revisions%rowtype;
  s jsonb;
  v_new int;
begin
  if p_entity not in ('pages', 'page_sections', 'navigation_items', 'website_settings') then
    raise exception 'invalid_entity' using errcode = 'check_violation';
  end if;
  if p_entity = 'website_settings' and not private.is_cms_setting_key(p_entity_id) then
    raise exception 'invalid_entity: only CMS settings keys have revisions' using errcode = 'check_violation';
  end if;
  if not public.has_permission(public.content_revision_permission(p_entity, p_entity_id)) then
    raise exception 'forbidden: % required', public.content_revision_permission(p_entity, p_entity_id)
      using errcode = 'insufficient_privilege';
  end if;
  select * into rv from public.content_revisions where entity = p_entity and entity_id = p_entity_id and version = p_version;
  if rv.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  s := rv.snapshot;
  perform set_config('fixerr.revision_note', 'restore of v' || p_version, true);

  if p_entity = 'pages' then
    insert into public.pages as t (id, slug, title, locale, seo, is_placeholder)
    values ((s ->> 'id')::uuid, s ->> 'slug', s ->> 'title', s ->> 'locale', coalesce(s -> 'seo', '{}'::jsonb),
            coalesce((s ->> 'is_placeholder')::boolean, false))
    on conflict (id) do update set slug = excluded.slug, title = excluded.title, locale = excluded.locale, seo = excluded.seo;
  elsif p_entity = 'page_sections' then
    insert into public.page_sections as t (id, page_id, kind, content, sort_order, visible)
    values ((s ->> 'id')::uuid, (s ->> 'page_id')::uuid, s ->> 'kind', coalesce(s -> 'content', '{}'::jsonb),
            coalesce((s ->> 'sort_order')::int, 0), coalesce((s ->> 'visible')::boolean, true))
    on conflict (id) do update set kind = excluded.kind, content = excluded.content, sort_order = excluded.sort_order,
                                   visible = excluded.visible, deleted_at = null;
  elsif p_entity = 'navigation_items' then
    insert into public.navigation_items as t (id, menu, parent_id, label, href, locale, sort_order, visible)
    values ((s ->> 'id')::uuid, s ->> 'menu', (s ->> 'parent_id')::uuid, s ->> 'label', s ->> 'href', s ->> 'locale',
            coalesce((s ->> 'sort_order')::int, 0), coalesce((s ->> 'visible')::boolean, true))
    on conflict (id) do update set menu = excluded.menu, parent_id = excluded.parent_id, label = excluded.label,
                                   href = excluded.href, locale = excluded.locale, sort_order = excluded.sort_order,
                                   visible = excluded.visible;
  else
    insert into public.website_settings as t (key, value, updated_by)
    values (p_entity_id, s -> 'value', auth.uid())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by;
  end if;

  perform set_config('fixerr.revision_note', '', true);
  select max(version) into v_new from public.content_revisions where entity = p_entity and entity_id = p_entity_id;
  perform private.audit(auth.uid(), 'content.revision_restored', p_entity, p_entity_id,
    jsonb_build_object('restored_version', p_version, 'new_version', v_new));
  return jsonb_build_object('entity', p_entity, 'entity_id', p_entity_id, 'restored_version', p_version, 'new_version', v_new);
exception
  when foreign_key_violation then
    raise exception 'parent_missing: the parent of this item no longer exists' using errcode = 'foreign_key_violation';
end;
$$;
revoke execute on function public.restore_revision(text, text, integer) from public, anon;
grant execute on function public.restore_revision(text, text, integer) to authenticated;
