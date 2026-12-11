-- =============================================================================
-- FIXERR MUSIC: 0300 memberships, tiers, exclusive content
-- Tier ranking: public(0) < free(1) < vip(2) < all_access(3)
-- =============================================================================

create table public.membership_plans (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique check (key ~ '^[a-z0-9_]{2,40}$'),
  tier        text not null check (tier in ('free', 'vip', 'all_access')),
  name        text not null check (length(name) between 2 and 80),
  description text check (description is null or length(description) <= 2000),
  price_cents bigint not null default 0 check (price_cents >= 0),
  currency    char(3) not null default 'USD' check (currency = 'USD'),
  interval    text check (interval in ('month', 'year')),
  approved    boolean not null default false,
  active      boolean not null default true,
  sort_order  integer not null default 0,
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint membership_plans_paid_interval check (price_cents = 0 or interval is not null)
);
comment on table public.membership_plans is 'Membership plans (tiers). Paid plans stay unavailable until approved (app gate + feature flag paidMembership).';
create index membership_plans_tier_idx on public.membership_plans (tier);

create table public.membership_benefits (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null references public.membership_plans(id) on delete cascade,
  label       text not null check (length(label) between 2 and 200),
  description text check (description is null or length(description) <= 1000),
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index membership_benefits_plan_idx on public.membership_benefits (plan_id, sort_order);

create table public.subscriptions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  plan_id              uuid not null references public.membership_plans(id) on update cascade,
  -- denormalised from the plan by trigger (app reads subscriptions.tier)
  tier                 text not null check (tier in ('free', 'vip', 'all_access')),
  status               text not null default 'incomplete'
                       check (status in ('incomplete', 'trialing', 'active', 'past_due', 'cancelled', 'expired')),
  price_cents          bigint not null default 0 check (price_cents >= 0),
  currency             char(3) not null default 'USD' check (private.is_supported_currency(currency)),
  current_period_start timestamptz,
  current_period_end   timestamptz,
  cancel_at_period_end boolean not null default false,
  cancelled_at         timestamptz,
  provider             text not null default 'manual' check (provider ~ '^[a-z_]{2,30}$'),
  provider_subscription_id text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint subscriptions_period check (current_period_end is null or current_period_start is null or current_period_end > current_period_start),
  constraint subscriptions_provider_ref unique (provider, provider_subscription_id)
);
create index subscriptions_user_idx on public.subscriptions (user_id, status, current_period_end desc);
create index subscriptions_plan_idx on public.subscriptions (plan_id);

create or replace function private.subscriptions_set_tier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.tier into new.tier from public.membership_plans p where p.id = new.plan_id;
  return new;
end;
$$;
create trigger trg_subscriptions_set_tier before insert or update of plan_id on public.subscriptions
  for each row execute function private.subscriptions_set_tier();

-- Tier check used by RLS. public -> anyone; free -> any active signed-in user;
-- vip/all_access -> an active/trialing, unexpired subscription of that tier or higher.
create or replace function public.has_tier(p_tier text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rank int;
  v_have int;
begin
  v_rank := case p_tier when 'public' then 0 when 'free' then 1 when 'vip' then 2 when 'all_access' then 3 else null end;
  if v_rank is null then return false; end if;
  if v_rank = 0 then return true; end if;
  if auth.uid() is null or not public.is_active_user() then return false; end if;
  if v_rank = 1 then return true; end if;
  select max(case s.tier when 'free' then 1 when 'vip' then 2 when 'all_access' then 3 end) into v_have
  from public.subscriptions s
  where s.user_id = auth.uid()
    and s.status in ('active', 'trialing')
    and (s.current_period_end is null or s.current_period_end > now());
  return coalesce(v_have, 1) >= v_rank;
end;
$$;

create table public.exclusive_content (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 2 and 200),
  kind         text not null check (kind in ('video', 'audio', 'post', 'livestream')),
  required_tier text not null check (required_tier in ('free', 'vip', 'all_access')),
  summary      text check (summary is null or length(summary) <= 1000),
  body         text check (body is null or length(body) <= 50000),
  -- object path inside the PRIVATE member-media bucket; served only through short-lived signed URLs
  media_path   text check (media_path is null or (media_path !~ '^/' and media_path !~ '\.\.')),
  published_at date not null default current_date,
  published    boolean not null default false,
  is_placeholder boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index exclusive_content_published_idx on public.exclusive_content (published, published_at desc);

create table public.content_access (
  id          uuid primary key default gen_random_uuid(),
  content_id  uuid not null references public.exclusive_content(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  granted_by  uuid references public.profiles(id) on delete set null,
  reason      text check (reason is null or length(reason) <= 200),
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (content_id, user_id)
);
comment on table public.content_access is 'Explicit per-user grants to exclusive content (e.g. giveaway prizes), in addition to tier access.';
create index content_access_user_idx on public.content_access (user_id);
create index content_access_granted_by_idx on public.content_access (granted_by);

-- RLS --------------------------------------------------------------------------
alter table public.membership_plans enable row level security;
alter table public.membership_benefits enable row level security;
alter table public.subscriptions enable row level security;
alter table public.exclusive_content enable row level security;
alter table public.content_access enable row level security;

create policy membership_plans_public_read on public.membership_plans for select to anon, authenticated
  using (active);
create policy membership_plans_staff on public.membership_plans for all to authenticated
  using ((select public.has_permission('memberships.manage')))
  with check ((select public.has_permission('memberships.manage')));

create policy membership_benefits_public_read on public.membership_benefits for select to anon, authenticated
  using (active and exists (select 1 from public.membership_plans p where p.id = plan_id));
create policy membership_benefits_staff on public.membership_benefits for all to authenticated
  using ((select public.has_permission('memberships.manage')))
  with check ((select public.has_permission('memberships.manage')));

create policy subscriptions_select_own on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
-- owner may only flip cancel_at_period_end (column grant below)
create policy subscriptions_update_own on public.subscriptions for update to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (user_id = (select auth.uid()));
create policy subscriptions_select_staff on public.subscriptions for select to authenticated
  using ((select public.has_permission('memberships.manage')) or (select public.has_permission('finance.view')));

create policy exclusive_content_member_read on public.exclusive_content for select to authenticated
  using (published and (
    public.has_tier(required_tier)
    or exists (select 1 from public.content_access ca
               where ca.content_id = exclusive_content.id and ca.user_id = (select auth.uid())
                 and (ca.expires_at is null or ca.expires_at > now()))));
create policy exclusive_content_staff on public.exclusive_content for all to authenticated
  using ((select public.has_permission('memberships.manage')))
  with check ((select public.has_permission('memberships.manage')));

create policy content_access_select_own on public.content_access for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy content_access_staff on public.content_access for all to authenticated
  using ((select public.has_permission('memberships.manage')))
  with check ((select public.has_permission('memberships.manage')));

revoke update on public.subscriptions from authenticated;
grant update (cancel_at_period_end) on public.subscriptions to authenticated;
revoke insert, delete on public.subscriptions from authenticated;
revoke all on public.subscriptions, public.content_access from anon;

-- Teasers: the ONLY public projection of exclusive_content (no body, no media_path).
create or replace function public.exclusive_content_teasers()
returns table (id uuid, title text, kind text, required_tier text, summary text, published_at date)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.kind, e.required_tier, e.summary, e.published_at
  from public.exclusive_content e
  where e.published;
$$;

-- Compatibility views (security_invoker so caller RLS applies) --------------------
create view public.exclusive_content_index with (security_invoker = true) as
  select t.id, t.title, t.kind, t.required_tier, t.summary, t.published_at
  from public.exclusive_content_teasers() t;
comment on view public.exclusive_content_index is 'Compatibility view: public teaser metadata only, sourced from exclusive_content_teasers().';

create view public.memberships with (security_invoker = true) as
  select p.key as id,
         p.tier,
         p.name,
         p.description,
         p.price_cents as price_usd_cents,
         p.currency,
         p.interval,
         coalesce(array(select b.label from public.membership_benefits b
                        where b.plan_id = p.id and b.active order by b.sort_order, b.label), '{}'::text[]) as benefits,
         p.approved,
         p.active,
         p.sort_order,
         p.is_placeholder
  from public.membership_plans p;
comment on view public.memberships is 'Compatibility view over membership_plans (+ aggregated benefits, read-only). id = plan key.';

grant select on public.exclusive_content_index, public.memberships to anon, authenticated;

select private.attach_standard_triggers(t) from unnest(array[
  'public.membership_plans', 'public.membership_benefits', 'public.subscriptions',
  'public.exclusive_content', 'public.content_access'
]::regclass[]) t;
