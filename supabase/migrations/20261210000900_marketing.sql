-- =============================================================================
-- FIXERR MUSIC: 0900 marketing and community
-- Public submissions (contact, newsletter, giveaway entries) are inserted by server
-- actions with the service role after zod validation, honeypot and rate limiting.
-- There are NO anon insert policies on these tables.
-- =============================================================================

create table public.newsletter_subscribers (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email) and length(email) between 3 and 254),
  locale        text not null default 'en' check (locale in ('en', 'pap', 'nl', 'es')),
  status        text not null default 'pending' check (status in ('pending', 'subscribed', 'unsubscribed')),
  confirm_token text unique check (confirm_token is null or length(confirm_token) between 16 and 128),
  confirmed_at  timestamptz,
  unsubscribed_at timestamptz,
  user_id       uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint newsletter_confirmed check (status <> 'subscribed' or confirmed_at is not null)
);
create index newsletter_subscribers_status_idx on public.newsletter_subscribers (status, confirmed_at);
create index newsletter_subscribers_user_idx on public.newsletter_subscribers (user_id);

create table public.contact_messages (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null check (kind ~ '^(general|partnership:[a-z_]+|quote:.{1,80})$'),
  name           text not null check (length(name) between 1 and 120),
  email          text not null check (email = lower(email) and length(email) between 3 and 254),
  subject        text not null check (length(subject) between 1 and 200),
  message        text not null check (length(message) between 1 and 5000),
  status         text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  assigned_to    uuid references public.profiles(id) on delete set null,
  source_ip_hash text check (source_ip_hash is null or source_ip_hash ~ '^[0-9a-f]{16,64}$'),
  anonymised_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index contact_messages_email_idx on public.contact_messages (email);
create index contact_messages_assigned_idx on public.contact_messages (assigned_to);

create table public.sponsors (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(name) between 1 and 160),
  logo_url       text check (logo_url is null or logo_url ~ '^(https://|/)'),
  url            text check (url is null or url ~ '^https://'),
  contract_start date,
  contract_end   date,
  notes          text check (notes is null or length(notes) <= 5000),
  verified       boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint sponsors_contract check (contract_end is null or contract_start is null or contract_end >= contract_start)
);
comment on table public.sponsors is 'Internal sponsor records (contracts, notes). Not publicly readable.';

create table public.collaborations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 160),
  kind        text not null check (kind in ('artist', 'producer', 'label', 'brand', 'sponsor', 'media')),
  description text check (description is null or length(description) <= 2000),
  url         text check (url is null or url ~ '^https://'),
  image_url   text check (image_url is null or image_url ~ '^(https://|/)'),
  verified    boolean not null default false,
  published   boolean not null default false,
  sort_order  integer not null default 0,
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- CLAUDE.md: no fabricated partnerships. Only verified entries may be published.
  constraint collaborations_verified_to_publish check (not published or verified)
);
create index collaborations_public_idx on public.collaborations (published, verified, sort_order);

create table public.giveaways (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  title               text not null check (length(title) between 2 and 200),
  prize               text not null check (length(prize) between 2 and 300),
  description         text check (description is null or length(description) <= 5000),
  image_url           text check (image_url is null or image_url ~ '^(https://|/)'),
  starts_at           timestamptz not null,
  ends_at             timestamptz not null,
  eligibility         text not null check (length(eligibility) between 2 and 10000),
  requirements        text[] not null default '{}',
  members_only        boolean not null default false,
  status              text not null default 'draft' check (status in ('draft', 'published', 'closed', 'winner_announced')),
  rules_approved_at   timestamptz,
  rules_approved_by   uuid references public.profiles(id) on delete set null,
  winner_display_name text check (winner_display_name is null or length(winner_display_name) between 2 and 80),
  is_placeholder      boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint giveaways_window check (ends_at > starts_at),
  constraint giveaways_rules_before_publish check (status = 'draft' or rules_approved_at is not null),
  constraint giveaways_winner check (status <> 'winner_announced' or winner_display_name is not null)
);
create index giveaways_status_idx on public.giveaways (status, ends_at desc);
create index giveaways_rules_approved_by_idx on public.giveaways (rules_approved_by);

-- Rules approval may only be set by an administrator-level permission, and by the acting user.
create or replace function private.giveaways_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.rules_approved_at is distinct from old.rules_approved_at or new.rules_approved_by is distinct from old.rules_approved_by) then
    if not public.has_permission('settings.manage') then
      raise exception 'forbidden: approving giveaway rules requires settings.manage' using errcode = 'insufficient_privilege';
    end if;
    if new.rules_approved_by is distinct from auth.uid() then
      raise exception 'rules_approved_by must be the acting user' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_giveaways_guard before update on public.giveaways
  for each row execute function private.giveaways_guard();

create table public.giveaway_entries (
  id               uuid primary key default gen_random_uuid(),
  giveaway_id      uuid not null references public.giveaways(id) on delete cascade,
  user_id          uuid references public.profiles(id) on delete set null,
  name             text not null check (length(name) between 1 and 120),
  email            text not null check (email = lower(email) and length(email) between 3 and 254),
  email_normalized text not null check (length(email_normalized) between 3 and 254),
  country          text not null check (length(country) between 2 and 80),
  disqualified     boolean not null default false,
  disqualified_reason text check (disqualified_reason is null or length(disqualified_reason) <= 500),
  is_winner        boolean not null default false,
  source_ip_hash   text check (source_ip_hash is null or source_ip_hash ~ '^[0-9a-f]{16,64}$'),
  anonymised_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (giveaway_id, email_normalized),
  constraint giveaway_entries_winner_valid check (not (is_winner and disqualified))
);
create index giveaway_entries_giveaway_idx on public.giveaway_entries (giveaway_id, disqualified, is_winner);
create index giveaway_entries_user_idx on public.giveaway_entries (user_id);

create table public.giveaway_winners (
  id                  uuid primary key default gen_random_uuid(),
  giveaway_id         uuid not null references public.giveaways(id) on delete cascade,
  entry_id            uuid not null unique references public.giveaway_entries(id) on delete cascade,
  drawn_by            uuid references public.profiles(id) on delete set null,
  drawn_at            timestamptz not null default now(),
  notified_at         timestamptz,
  accepted_at         timestamptz,
  public_display_name text check (public_display_name is null or length(public_display_name) between 2 and 80),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index giveaway_winners_giveaway_idx on public.giveaway_winners (giveaway_id);
create index giveaway_winners_drawn_by_idx on public.giveaway_winners (drawn_by);

-- The app flags winners with giveaway_entries.is_winner; mirror into giveaway_winners.
create or replace function private.giveaway_entries_winner_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_winner and not coalesce(old.is_winner, false) then
    insert into public.giveaway_winners (giveaway_id, entry_id, drawn_by) values (new.giveaway_id, new.id, auth.uid())
    on conflict (entry_id) do nothing;
  elsif not new.is_winner and coalesce(old.is_winner, false) then
    delete from public.giveaway_winners where entry_id = new.id;
  end if;
  return new;
end;
$$;
create trigger trg_giveaway_entries_winner after insert or update of is_winner on public.giveaway_entries
  for each row execute function private.giveaway_entries_winner_sync();

create table public.giveaway_audit (
  id          uuid primary key default gen_random_uuid(),
  giveaway_id uuid not null references public.giveaways(id) on delete cascade,
  actor_id    uuid references public.profiles(id) on delete set null default auth.uid(),
  action      text not null check (action ~ '^[a-z_.]{2,60}$'),
  details     jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index giveaway_audit_giveaway_idx on public.giveaway_audit (giveaway_id, created_at desc);
create index giveaway_audit_actor_idx on public.giveaway_audit (actor_id);

-- RLS --------------------------------------------------------------------------
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;
alter table public.sponsors enable row level security;
alter table public.collaborations enable row level security;
alter table public.giveaways enable row level security;
alter table public.giveaway_entries enable row level security;
alter table public.giveaway_winners enable row level security;
alter table public.giveaway_audit enable row level security;

select private.add_staff_policy('public.newsletter_subscribers', 'newsletter.manage');
select private.add_staff_policy('public.sponsors', 'messages.manage');
select private.add_staff_policy('public.collaborations', 'messages.manage');
select private.add_staff_policy('public.giveaways', 'giveaways.manage');
select private.add_staff_policy('public.giveaway_winners', 'giveaways.manage');

create policy contact_messages_select_staff on public.contact_messages for select to authenticated
  using ((select public.has_permission('messages.manage')) or (select public.has_permission('quotations.manage')));
create policy contact_messages_update_staff on public.contact_messages for update to authenticated
  using ((select public.has_permission('messages.manage'))) with check ((select public.has_permission('messages.manage')));

create policy public_read on public.collaborations for select to anon, authenticated using (published and verified);
create policy public_read on public.giveaways for select to anon, authenticated
  using (status in ('published', 'closed', 'winner_announced') and rules_approved_at is not null);

create policy giveaway_entries_select_own on public.giveaway_entries for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy giveaway_entries_select_staff on public.giveaway_entries for select to authenticated
  using ((select public.has_permission('giveaways.manage')));
create policy giveaway_entries_update_staff on public.giveaway_entries for update to authenticated
  using ((select public.has_permission('giveaways.manage'))) with check ((select public.has_permission('giveaways.manage')));

create policy giveaway_audit_select_staff on public.giveaway_audit for select to authenticated
  using ((select public.has_permission('giveaways.manage')) or (select public.has_permission('security.view')));
create policy giveaway_audit_insert_staff on public.giveaway_audit for insert to authenticated
  with check ((select public.has_permission('giveaways.manage')) and actor_id = (select auth.uid()));

revoke all on public.newsletter_subscribers, public.contact_messages, public.sponsors, public.giveaway_entries,
  public.giveaway_winners, public.giveaway_audit from anon;
revoke insert, delete on public.contact_messages, public.giveaway_entries from authenticated;
revoke update, delete on public.giveaway_audit from authenticated, service_role;

select private.attach_standard_triggers(t) from unnest(array[
  'public.newsletter_subscribers', 'public.contact_messages', 'public.sponsors', 'public.collaborations',
  'public.giveaways', 'public.giveaway_entries', 'public.giveaway_winners', 'public.giveaway_audit'
]::regclass[]) t;
