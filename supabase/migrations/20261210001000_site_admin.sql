-- =============================================================================
-- FIXERR MUSIC: 1000 website administration, analytics, rate limiting,
-- dashboard stats and account anonymisation.
-- =============================================================================

create table public.website_settings (
  key        text primary key check (key ~ '^[a-z][a-zA-Z0-9:_-]{1,60}$'),
  value      jsonb not null,
  -- Allow-list of keys readable by anon (the app reads all settings with the visitor's client).
  -- Any other key is staff-only by default. Adding a public key requires a migration.
  is_public  boolean generated always as (
    key in ('artistName', 'brandName', 'heroHeadline', 'heroSubheadline', 'shortBio', 'managementEmail', 'bookingEmail',
            'whatsapp', 'baseCountry', 'socials', 'instagramPostUrls', 'latestVideoYoutubeId', 'features', 'currency',
            'epk', 'shipping', 'media', 'seo')
    or key like 'page:%') stored,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index website_settings_updated_by_idx on public.website_settings (updated_by);

-- Which permission writes which key (docs/ROLE_PERMISSION_MATRIX.md).
create or replace function public.website_setting_permission(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_key = 'features' then 'modules.manage'
    when p_key = 'seo' then 'seo.manage'
    when p_key like 'page:%' or p_key in ('heroHeadline', 'heroSubheadline', 'shortBio', 'epk', 'instagramPostUrls', 'latestVideoYoutubeId')
      then 'content.manage'
    when p_key in ('artistName', 'brandName', 'socials', 'managementEmail', 'bookingEmail', 'whatsapp', 'baseCountry', 'media')
      then 'branding.manage'
    else 'settings.manage'  -- currency, shipping, payment/integration keys, anything new
  end;
$$;

-- Turning on livePayments / paidMembership is a settings.manage decision even inside "features".
create or replace function private.website_settings_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.updated_by := auth.uid();
    if new.key = 'features' and (
         (new.value -> 'livePayments') is distinct from (case when tg_op = 'UPDATE' then old.value -> 'livePayments' end)
      or (new.value -> 'paidMembership') is distinct from (case when tg_op = 'UPDATE' then old.value -> 'paidMembership' end))
       and not public.has_permission('settings.manage') then
      raise exception 'forbidden: changing livePayments/paidMembership requires settings.manage' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_website_settings_guard before insert or update on public.website_settings
  for each row execute function private.website_settings_guard();

create table public.pages (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$' and length(slug) <= 120),
  title        text not null check (length(title) between 1 and 200),
  locale       text not null default 'en' check (locale in ('en', 'pap', 'nl', 'es')),
  seo          jsonb not null default '{}'::jsonb check (jsonb_typeof(seo) = 'object'),
  published    boolean not null default false,
  published_at timestamptz,
  is_placeholder boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.page_sections (
  id         uuid primary key default gen_random_uuid(),
  page_id    uuid not null references public.pages(id) on delete cascade,
  kind       text not null check (kind ~ '^[a-z_]{2,40}$'),
  content    jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  sort_order integer not null default 0,
  visible    boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index page_sections_page_idx on public.page_sections (page_id, sort_order);

create table public.navigation_items (
  id         uuid primary key default gen_random_uuid(),
  menu       text not null check (menu in ('header', 'footer', 'mobile')),
  parent_id  uuid references public.navigation_items(id) on delete cascade,
  label      text not null check (length(label) between 1 and 60),
  href       text not null check (href ~ '^(/|https://)' and length(href) <= 500),
  locale     text check (locale is null or locale in ('en', 'pap', 'nl', 'es')),
  sort_order integer not null default 0,
  visible    boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index navigation_items_menu_idx on public.navigation_items (menu, sort_order);
create index navigation_items_parent_idx on public.navigation_items (parent_id);

create table public.translations (
  id          uuid primary key default gen_random_uuid(),
  key         text not null check (key ~ '^[a-zA-Z0-9_.-]{1,120}$'),
  locale      text not null check (locale in ('en', 'pap', 'nl', 'es')),
  value       text not null check (length(value) <= 10000),
  reviewed    boolean not null default false,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (key, locale)
);
create index translations_locale_idx on public.translations (locale, reviewed);
create index translations_reviewed_by_idx on public.translations (reviewed_by);

create table public.feature_flags (
  key         text primary key check (key ~ '^[a-zA-Z][a-zA-Z0-9_]{1,40}$'),
  enabled     boolean not null default false,
  description text check (description is null or length(description) <= 500),
  updated_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.feature_flags is 'Server-side flags. NOTE: the app currently reads module toggles from website_settings key "features".';
create index feature_flags_updated_by_idx on public.feature_flags (updated_by);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind ~ '^[a-z_.]{2,60}$'),
  title      text not null check (length(title) between 1 and 200),
  body       text check (body is null or length(body) <= 2000),
  link       text check (link is null or link ~ '^/'),
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

create table public.analytics_events (
  id           bigint generated always as identity primary key,
  type         text not null check (type in ('page_view', 'track_play', 'video_play', 'booking_submit', 'checkout_start', 'newsletter_signup', 'outbound_click')),
  path         text not null check (path ~ '^/' and length(path) <= 300),
  data         jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 4000),
  visitor_hash text check (visitor_hash is null or visitor_hash ~ '^[0-9a-f]{16,64}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at desc);
create index analytics_events_type_idx on public.analytics_events (type, created_at desc);

create table public.rate_limits (
  key          text primary key check (length(key) between 1 and 200),
  window_start timestamptz not null default now(),
  hits         integer not null default 0 check (hits >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- Fixed-window limiter. Returns true when the request is allowed.
create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid_rate_limit_arguments' using errcode = 'check_violation';
  end if;
  insert into public.rate_limits as rl (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1 else rl.hits + 1 end,
        window_start = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then now() else rl.window_start end
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

-- -----------------------------------------------------------------------------
-- Dashboard stats (analytics.view). Revenue figures need finance.view: null otherwise.
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - interval '30 days';
  v_fin boolean := public.has_permission('finance.view');
  v_paid text[] := array['paid', 'processing', 'ready_for_pickup', 'shipped', 'completed'];
begin
  if not public.has_permission('analytics.view') then
    raise exception 'forbidden: analytics.view required' using errcode = 'insufficient_privilege';
  end if;
  return jsonb_build_object(
    'visitors_30d', (select count(distinct visitor_hash) from public.analytics_events where created_at >= v_since),
    'page_views_30d', (select count(*) from public.analytics_events where type = 'page_view' and created_at >= v_since),
    'track_plays_30d', (select count(*) from public.analytics_events where type = 'track_play' and created_at >= v_since),
    'video_plays_30d', (select count(*) from public.analytics_events where type = 'video_play' and created_at >= v_since),
    'checkout_starts_30d', (select count(*) from public.analytics_events where type = 'checkout_start' and created_at >= v_since),
    'orders_30d', (select count(*) from public.orders where created_at >= v_since),
    'booking_submits_30d', (select count(*) from public.bookings where created_at >= v_since),
    'popular_tracks', coalesce((
      select jsonb_agg(jsonb_build_object('track_id', x.track_id, 'title', t.title, 'plays', x.plays) order by x.plays desc)
      from (select data ->> 'trackId' as track_id, count(*) as plays from public.analytics_events
             where type = 'track_play' and created_at >= v_since and data ? 'trackId'
             group by 1 order by 2 desc limit 10) x
      left join public.tracks t on t.id::text = x.track_id), '[]'::jsonb),
    'bookings_by_status', coalesce((select jsonb_object_agg(status, n) from
      (select status, count(*) as n from public.bookings group by status) s), '{}'::jsonb),
    'newsletter_by_month', coalesce((
      select jsonb_agg(jsonb_build_object('month', m, 'subscribers', n) order by m)
      from (select to_char(date_trunc('month', confirmed_at), 'YYYY-MM') as m, count(*) as n
              from public.newsletter_subscribers
             where status = 'subscribed' and confirmed_at >= now() - interval '12 months'
             group by 1) s), '[]'::jsonb),
    'revenue_visible', v_fin,
    'booking_revenue_usd_cents', case when v_fin then (select coalesce(sum(quoted_amount_usd_cents), 0) from public.bookings where status in ('confirmed', 'completed')) end,
    'merch_revenue_usd_cents', case when v_fin then (select coalesce(sum(oi.line_usd_cents), 0) from public.order_items oi join public.orders o on o.id = oi.order_id where oi.kind = 'product' and o.status = any (v_paid)) end,
    'beat_revenue_usd_cents', case when v_fin then (select coalesce(sum(oi.line_usd_cents), 0) from public.order_items oi join public.orders o on o.id = oi.order_id where oi.kind = 'beat' and o.status = any (v_paid)) end,
    'membership_revenue_usd_cents', case when v_fin then (select coalesce(sum(amount_cents), 0) from public.payments where subscription_id is not null and type = 'payment.succeeded' and currency = 'USD') end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Account deletion step 1 (service role): anonymise personal data that must outlive
-- the account (financial records), then the server deletes the auth user, which
-- cascades profile, roles, addresses, preferences, consents, carts, subscriptions, notifications.
create or replace function public.anonymise_user(p_user_id uuid, p_reason text default 'user_request')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_tomb  text := 'deleted+' || replace(p_user_id::text, '-', '') || '@invalid.invalid';
  n_orders int; n_bookings int; n_entries int; n_msgs int; n_news int;
begin
  select email into v_email from public.profiles where id = p_user_id for update;
  if not found then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  -- last-super-admin guard fires here if applicable
  update public.profiles set status = 'deleted', status_reason = left(p_reason, 500), deleted_at = now(),
         display_name = null, avatar_url = null where id = p_user_id;
  update public.orders set email = v_tomb, customer_name = 'Deleted customer', phone = null,
         shipping_address = case when fulfillment = 'pickup' then null else '[removed]' end, anonymised_at = now()
   where user_id = p_user_id or (v_email is not null and email = v_email);
  get diagnostics n_orders = row_count;
  update public.bookings set email = v_tomb, customer_name = 'Deleted customer', whatsapp = null, organization = null,
         details = null, source_ip_hash = null, anonymised_at = now()
   where user_id = p_user_id or (v_email is not null and email = v_email);
  get diagnostics n_bookings = row_count;
  update public.quotations set email = v_tomb, customer_name = 'Deleted customer'
   where user_id = p_user_id or (v_email is not null and email = v_email);
  update public.beat_purchases set licensee_name = 'Deleted customer' where user_id = p_user_id;
  update public.giveaway_entries set name = 'Deleted entrant', email = v_tomb, email_normalized = v_tomb || ':' || id::text,
         source_ip_hash = null, anonymised_at = now()
   where user_id = p_user_id or (v_email is not null and email = v_email);
  get diagnostics n_entries = row_count;
  update public.contact_messages set name = 'Deleted sender', email = v_tomb, message = '[removed on account deletion]',
         source_ip_hash = null, anonymised_at = now()
   where v_email is not null and email = v_email;
  get diagnostics n_msgs = row_count;
  delete from public.newsletter_subscribers where user_id = p_user_id or (v_email is not null and email = v_email);
  get diagnostics n_news = row_count;
  perform private.audit(null, 'account.anonymised', 'profiles', p_user_id::text,
    jsonb_build_object('orders', n_orders, 'bookings', n_bookings, 'giveaway_entries', n_entries,
                       'contact_messages', n_msgs, 'newsletter_deleted', n_news, 'reason', left(p_reason, 200)));
  return jsonb_build_object('orders', n_orders, 'bookings', n_bookings, 'giveaway_entries', n_entries,
                            'contact_messages', n_msgs, 'newsletter_deleted', n_news);
end;
$$;

-- RLS --------------------------------------------------------------------------
alter table public.website_settings enable row level security;
alter table public.pages enable row level security;
alter table public.page_sections enable row level security;
alter table public.navigation_items enable row level security;
alter table public.translations enable row level security;
alter table public.feature_flags enable row level security;
alter table public.notifications enable row level security;
alter table public.analytics_events enable row level security;
alter table public.rate_limits enable row level security;

create policy public_read on public.website_settings for select to anon, authenticated using (is_public);
create policy staff_read on public.website_settings for select to authenticated
  using ((select public.has_permission(public.website_setting_permission(key))));
create policy staff_insert on public.website_settings for insert to authenticated
  with check (public.has_permission(public.website_setting_permission(key)));
create policy staff_update on public.website_settings for update to authenticated
  using (public.has_permission(public.website_setting_permission(key)))
  with check (public.has_permission(public.website_setting_permission(key)));
create policy staff_delete on public.website_settings for delete to authenticated
  using ((select public.has_permission('settings.manage')));

create policy public_read on public.pages for select to anon, authenticated using (published);
create policy public_read on public.page_sections for select to anon, authenticated
  using (visible and exists (select 1 from public.pages p where p.id = page_sections.page_id));
create policy public_read on public.navigation_items for select to anon, authenticated using (visible);
create policy public_read on public.translations for select to anon, authenticated using (reviewed);
create policy public_read on public.feature_flags for select to anon, authenticated using (true);

select private.add_staff_policy('public.pages', 'content.manage');
select private.add_staff_policy('public.page_sections', 'content.manage');
select private.add_staff_policy('public.navigation_items', 'content.manage');
select private.add_staff_policy('public.translations', 'translations.manage');
select private.add_staff_policy('public.feature_flags', 'modules.manage');

create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (user_id = (select auth.uid()));

create policy analytics_events_select_staff on public.analytics_events for select to authenticated
  using ((select public.has_permission('analytics.view')));
-- rate_limits: no policies at all (definer function only)

revoke all on public.rate_limits from anon, authenticated;
revoke all on public.analytics_events, public.notifications from anon;
revoke insert, update, delete on public.analytics_events from authenticated;
revoke insert, delete, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke execute on function public.rate_limit_hit(text, integer, integer), public.anonymise_user(uuid, text) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer), public.anonymise_user(uuid, text) to service_role;
revoke execute on function public.admin_dashboard_stats() from public, anon;
grant execute on function public.admin_dashboard_stats() to authenticated;

select private.attach_standard_triggers(t) from unnest(array[
  'public.website_settings', 'public.pages', 'public.page_sections', 'public.navigation_items', 'public.translations',
  'public.feature_flags', 'public.notifications', 'public.analytics_events', 'public.rate_limits'
]::regclass[]) t;
