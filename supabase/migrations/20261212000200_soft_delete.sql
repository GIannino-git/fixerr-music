-- =============================================================================
-- FIXERR MUSIC: 20261212000200 soft delete for content and catalogue tables (Phase C, WP1)
-- - deleted_at timestamptz on 17 tables (all exist; verified against 0300-1000).
-- - Public and member read policies add "deleted_at is null". Staff policies are
--   unchanged, so staff still see deleted rows (trash / restore).
-- - Slug unique constraints become partial unique indexes "where deleted_at is null",
--   so a slug can be reused after its row is soft-deleted.
--   SKUs (product_variants.sku) and discount codes stay globally unique on purpose:
--   orders and the stock ledger refer to them by value.
-- - purge_soft_deleted(p_older_than) hard-deletes rows soft-deleted longer than the
--   interval (default 90 days), service_role only. Rows with commercial history
--   (sold products/variants/beats, used discount codes) are kept.
-- pages / page_sections public reads are replaced in 20261212000300 (publish model).
-- Forward-only. Owner: database-architect.
-- =============================================================================

do $$
declare t text;
begin
  foreach t in array array['releases', 'tracks', 'videos', 'events', 'services', 'products', 'product_variants',
                           'sponsors', 'collaborations', 'exclusive_content', 'media_assets', 'pages', 'page_sections',
                           'membership_benefits', 'beat_prices', 'discount_codes', 'beats'] loop
    execute format('alter table public.%I add column deleted_at timestamptz', t);
    execute format('create index %I on public.%I (deleted_at) where deleted_at is not null', t || '_deleted_at_idx', t);
  end loop;
end $$;

-- Slug uniqueness only among live rows ---------------------------------------------
alter table public.releases drop constraint releases_slug_key;
create unique index releases_slug_live_key on public.releases (slug) where deleted_at is null;
alter table public.videos drop constraint videos_slug_key;
create unique index videos_slug_live_key on public.videos (slug) where deleted_at is null;
alter table public.events drop constraint events_slug_key;
create unique index events_slug_live_key on public.events (slug) where deleted_at is null;
alter table public.services drop constraint services_slug_key;
create unique index services_slug_live_key on public.services (slug) where deleted_at is null;
alter table public.products drop constraint products_slug_key;
create unique index products_slug_live_key on public.products (slug) where deleted_at is null;
alter table public.beats drop constraint beats_slug_key;
create unique index beats_slug_live_key on public.beats (slug) where deleted_at is null;
alter table public.pages drop constraint pages_slug_key;
create unique index pages_slug_live_key on public.pages (slug) where deleted_at is null;
-- lookups by slug (deleted rows included) keep an index
create index releases_slug_idx on public.releases (slug);
create index products_slug_idx on public.products (slug);
create index beats_slug_idx on public.beats (slug);

-- Public / member read policies ------------------------------------------------------
drop policy public_read on public.releases;
create policy public_read on public.releases for select to anon, authenticated
  using (published and deleted_at is null and (visibility = 'public' or public.has_tier(visibility)));

drop policy public_read on public.tracks;
create policy public_read on public.tracks for select to anon, authenticated
  using (deleted_at is null and exists (select 1 from public.releases r where r.id = tracks.release_id));

drop policy public_read on public.videos;
create policy public_read on public.videos for select to anon, authenticated
  using (published and deleted_at is null and (visibility = 'public' or public.has_tier(visibility)));

drop policy public_read on public.events;
create policy public_read on public.events for select to anon, authenticated using (published and deleted_at is null);

drop policy public_read on public.services;
create policy public_read on public.services for select to anon, authenticated using (active and deleted_at is null);

drop policy public_read on public.products;
create policy public_read on public.products for select to anon, authenticated using (active and deleted_at is null);

drop policy public_read on public.product_variants;
create policy public_read on public.product_variants for select to anon, authenticated
  using (active and deleted_at is null and exists (select 1 from public.products p where p.id = product_variants.product_id));

drop policy public_read on public.collaborations;
create policy public_read on public.collaborations for select to anon, authenticated
  using (published and verified and deleted_at is null);

drop policy public_read on public.media_assets;
create policy public_read on public.media_assets for select to anon, authenticated
  using (bucket = 'public-media' and rights_status = 'cleared' and deleted_at is null);

drop policy membership_benefits_public_read on public.membership_benefits;
create policy membership_benefits_public_read on public.membership_benefits for select to anon, authenticated
  using (active and deleted_at is null and exists (select 1 from public.membership_plans p where p.id = plan_id));

drop policy public_read on public.beats;
create policy public_read on public.beats for select to anon, authenticated using (status <> 'hidden' and deleted_at is null);

drop policy public_read on public.beat_prices;
create policy public_read on public.beat_prices for select to anon, authenticated
  using (deleted_at is null
         and exists (select 1 from public.beats b where b.id = beat_prices.beat_id)
         and exists (select 1 from public.beat_licenses l where l.id = beat_prices.license_id));

drop policy exclusive_content_member_read on public.exclusive_content;
create policy exclusive_content_member_read on public.exclusive_content for select to authenticated
  using (published and deleted_at is null and (
    public.has_tier(required_tier)
    or exists (select 1 from public.content_access ca
               where ca.content_id = exclusive_content.id and ca.user_id = (select auth.uid())
                 and (ca.expires_at is null or ca.expires_at > now()))));

-- Teasers and the memberships view must also hide deleted rows.
create or replace function public.exclusive_content_teasers()
returns table (id uuid, title text, kind text, required_tier text, summary text, published_at date)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.kind, e.required_tier, e.summary, e.published_at
  from public.exclusive_content e
  where e.published and e.deleted_at is null;
$$;

create or replace view public.memberships with (security_invoker = true) as
  select p.key as id,
         p.tier,
         p.name,
         p.description,
         p.price_cents as price_usd_cents,
         p.currency,
         p.interval,
         coalesce(array(select b.label from public.membership_benefits b
                        where b.plan_id = p.id and b.active and b.deleted_at is null
                        order by b.sort_order, b.label), '{}'::text[]) as benefits,
         p.approved,
         p.active,
         p.sort_order,
         p.is_placeholder
  from public.membership_plans p;

-- -----------------------------------------------------------------------------
-- Purge (service_role). Row-by-row so one referenced row cannot block the rest.
-- Returns counts plus the storage objects of purged media_assets: the caller must
-- delete those objects through the Storage API (SQL must not delete storage files).
-- -----------------------------------------------------------------------------
create or replace function private.purge_soft_deleted(p_older_than interval default '90 days')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cutoff timestamptz;
  v_tab text;
  v_id uuid;
  v_deleted jsonb := '{}'::jsonb;
  v_skipped jsonb := '{}'::jsonb;
  v_media jsonb := '[]'::jsonb;
  n_del int;
  n_skip int;
  m record;
  -- children before parents
  v_tables text[] := array['beat_prices', 'page_sections', 'membership_benefits', 'product_variants', 'tracks',
                           'releases', 'videos', 'events', 'services', 'products', 'sponsors', 'collaborations',
                           'exclusive_content', 'media_assets', 'pages', 'discount_codes', 'beats'];
begin
  if p_older_than is null or p_older_than < interval '1 day' then
    raise exception 'invalid_interval: at least 1 day' using errcode = 'check_violation';
  end if;
  v_cutoff := now() - p_older_than;
  foreach v_tab in array v_tables loop
    n_del := 0; n_skip := 0;
    for v_id in execute format('select id from public.%I where deleted_at is not null and deleted_at < $1 for update skip locked', v_tab)
      using v_cutoff loop
      -- commercial history is kept (financial retention; the stock ledger cascades from variants)
      if (v_tab = 'products' and exists (select 1 from public.order_items oi
                                          where oi.product_id = v_id
                                             or oi.variant_id in (select pv.id from public.product_variants pv where pv.product_id = v_id)))
         or (v_tab = 'product_variants' and exists (select 1 from public.order_items oi where oi.variant_id = v_id))
         or (v_tab = 'beats' and exists (select 1 from public.order_items oi where oi.beat_id = v_id))
         or (v_tab = 'discount_codes' and exists (select 1 from public.orders o where o.discount_code_id = v_id)) then
        n_skip := n_skip + 1;
        continue;
      end if;
      begin
        if v_tab = 'media_assets' then
          select bucket, path, thumbnail_path into m from public.media_assets where id = v_id;
        end if;
        execute format('delete from public.%I where id = $1', v_tab) using v_id;
        n_del := n_del + 1;
        if v_tab = 'media_assets' then
          v_media := v_media || jsonb_build_object('bucket', m.bucket, 'path', m.path);
          if m.thumbnail_path is not null then
            v_media := v_media || jsonb_build_object('bucket', m.bucket, 'path', m.thumbnail_path);
          end if;
        end if;
      exception when foreign_key_violation then
        n_skip := n_skip + 1;
      end;
    end loop;
    v_deleted := v_deleted || jsonb_build_object(v_tab, n_del);
    v_skipped := v_skipped || jsonb_build_object(v_tab, n_skip);
  end loop;
  perform private.audit(null, 'retention.purge_soft_deleted', 'content', null,
    jsonb_build_object('older_than', p_older_than::text, 'deleted', v_deleted, 'skipped', v_skipped));
  return jsonb_build_object('deleted', v_deleted, 'skipped', v_skipped, 'storage_objects', v_media);
end;
$$;
revoke execute on function private.purge_soft_deleted(interval) from public, anon, authenticated, service_role;

-- API entry point for the server cron (PostgREST does not expose the private schema).
create or replace function public.purge_soft_deleted(p_older_than interval default '90 days')
returns jsonb
language sql
security definer
set search_path = ''
as $$ select private.purge_soft_deleted(p_older_than) $$;
revoke execute on function public.purge_soft_deleted(interval) from public, anon, authenticated;
grant execute on function public.purge_soft_deleted(interval) to service_role;
