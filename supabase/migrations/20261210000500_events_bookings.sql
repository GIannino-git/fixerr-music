-- =============================================================================
-- FIXERR MUSIC: 0500 events, services, bookings, quotations
-- Booking status keys match src/lib/booking.ts.
-- Public booking requests are inserted by the server action with the service
-- role AFTER zod validation + rate limiting. There is NO anon insert policy.
-- =============================================================================

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title       text not null check (length(title) between 1 and 200),
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  timezone    text not null default 'America/Curacao',
  venue       text check (venue is null or length(venue) <= 200),
  city        text check (city is null or length(city) <= 100),
  country     text check (country is null or length(country) <= 100),
  poster_url  text check (poster_url is null or poster_url ~ '^(https://|/)'),
  ticket_url  text check (ticket_url is null or ticket_url ~ '^https://'),
  description text check (description is null or length(description) <= 5000),
  status      text not null default 'scheduled' check (status in ('scheduled', 'postponed', 'cancelled')),
  gallery     text[] not null default '{}',
  published   boolean not null default false,
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint events_time_order check (ends_at is null or ends_at >= starts_at)
);
create index events_published_idx on public.events (published, starts_at);

create table public.event_media (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references public.events(id) on delete cascade,
  media_asset_id uuid references public.media_assets(id) on delete set null,
  url            text check (url is null or url ~ '^(https://|/)'),
  kind           text not null check (kind in ('image', 'video')),
  caption        text check (caption is null or length(caption) <= 500),
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint event_media_source check (num_nonnulls(media_asset_id, url) >= 1)
);
create index event_media_event_idx on public.event_media (event_id, sort_order);
create index event_media_asset_idx on public.event_media (media_asset_id);

create table public.services (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name            text not null check (length(name) between 2 and 120),
  description     text check (description is null or length(description) <= 5000),
  price_usd_cents bigint check (price_usd_cents is null or price_usd_cents >= 0),  -- null = price on request
  currency        char(3) not null default 'USD' check (currency = 'USD'),
  price_from      boolean not null default false,
  duration_label  text check (duration_label is null or length(duration_label) <= 80),
  example_track_ids text[] not null default '{}',
  portfolio       text[] not null default '{}',
  bookable        boolean not null default true,
  active          boolean not null default false,
  sort_order      integer not null default 0,
  is_placeholder  boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index services_active_idx on public.services (active, sort_order);

create table public.bookings (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid references public.profiles(id) on delete set null,
  status              text not null default 'new'
                      check (status in ('new', 'under_review', 'quotation_sent', 'awaiting_deposit', 'confirmed', 'completed', 'cancelled', 'rejected')),
  customer_name       text not null check (length(customer_name) between 1 and 120),
  organization        text check (organization is null or length(organization) <= 160),
  email               text not null check (email = lower(email) and length(email) between 3 and 254),
  whatsapp            text check (whatsapp is null or whatsapp ~ '^\+?[0-9 ()-]{7,32}$'),
  event_type          text not null check (event_type in ('club', 'festival', 'private', 'corporate', 'wedding', 'concert', 'media', 'other')),
  event_date          date not null,
  event_location      text not null check (length(event_location) between 1 and 200),
  venue               text check (venue is null or length(venue) <= 200),
  estimated_audience  integer check (estimated_audience is null or estimated_audience between 1 and 1000000),
  budget              text check (budget is null or length(budget) <= 80),
  requested_service   text not null check (requested_service in ('live_performance', 'dj_set', 'appearance', 'feature', 'production', 'other')),
  service_id          uuid references public.services(id) on delete set null,
  details             text check (details is null or length(details) <= 4000),
  quoted_amount_usd_cents bigint check (quoted_amount_usd_cents is null or quoted_amount_usd_cents >= 0),
  deposit_usd_cents   bigint check (deposit_usd_cents is null or deposit_usd_cents >= 0),
  currency            char(3) not null default 'USD' check (currency = 'USD'),
  assigned_to         uuid references public.profiles(id) on delete set null,
  source_ip_hash      text check (source_ip_hash is null or source_ip_hash ~ '^[0-9a-f]{16,64}$'),
  anonymised_at       timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint bookings_deposit_le_quote check (deposit_usd_cents is null or quoted_amount_usd_cents is null or deposit_usd_cents <= quoted_amount_usd_cents)
);
create index bookings_status_idx on public.bookings (status, created_at desc);
create index bookings_event_date_idx on public.bookings (event_date);
create index bookings_user_idx on public.bookings (user_id);
create index bookings_service_idx on public.bookings (service_id);
create index bookings_assigned_idx on public.bookings (assigned_to);
create index bookings_email_idx on public.bookings (email);

create table public.booking_status_history (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  from_status text,
  to_status   text not null,
  changed_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index booking_status_history_booking_idx on public.booking_status_history (booking_id, created_at desc);
create index booking_status_history_changed_by_idx on public.booking_status_history (changed_by);

create table public.booking_notes (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null default auth.uid(),
  note       text not null check (length(note) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.booking_notes is 'Internal staff notes. Never visible to the customer.';
create index booking_notes_booking_idx on public.booking_notes (booking_id, created_at desc);
create index booking_notes_author_idx on public.booking_notes (author_id);

create table public.booking_availability (
  id          uuid primary key default gen_random_uuid(),
  date        date not null unique,
  status      text not null check (status in ('available', 'tentative', 'blocked', 'booked')),
  booking_id  uuid references public.bookings(id) on delete set null,
  event_id    uuid references public.events(id) on delete set null,
  internal_note text check (internal_note is null or length(internal_note) <= 1000),
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index booking_availability_booking_idx on public.booking_availability (booking_id);
create index booking_availability_event_idx on public.booking_availability (event_id);
create index booking_availability_created_by_idx on public.booking_availability (created_by);

create table public.quotations (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique check (number ~ '^Q-[0-9]{4}-[0-9A-Z]{4,12}$'),
  booking_id    uuid references public.bookings(id) on delete set null,
  user_id       uuid references public.profiles(id) on delete set null,
  service_id    uuid references public.services(id) on delete set null,
  customer_name text not null check (length(customer_name) between 1 and 120),
  email         text not null check (email = lower(email) and length(email) between 3 and 254),
  status        text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'expired', 'withdrawn')),
  currency      char(3) not null default 'USD' check (private.is_supported_currency(currency)),
  line_items    jsonb not null default '[]'::jsonb check (jsonb_typeof(line_items) = 'array'),
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  tax_cents     bigint not null default 0 check (tax_cents >= 0),
  total_cents   bigint not null default 0 check (total_cents >= 0),
  deposit_cents bigint not null default 0 check (deposit_cents >= 0),
  valid_until   date,
  terms         text check (terms is null or length(terms) <= 20000),
  sent_at       timestamptz,
  accepted_at   timestamptz,
  created_by    uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint quotations_total check (total_cents = subtotal_cents - discount_cents + tax_cents),
  constraint quotations_deposit check (deposit_cents <= total_cents)
);
create index quotations_booking_idx on public.quotations (booking_id);
create index quotations_user_idx on public.quotations (user_id);
create index quotations_service_idx on public.quotations (service_id);
create index quotations_created_by_idx on public.quotations (created_by);
create index quotations_status_idx on public.quotations (status);

-- Booking workflow ------------------------------------------------------------
create or replace function public.booking_transition_allowed(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_from
    when 'new'              then p_to in ('under_review', 'cancelled', 'rejected')
    when 'under_review'     then p_to in ('quotation_sent', 'cancelled', 'rejected')
    when 'quotation_sent'   then p_to in ('awaiting_deposit', 'under_review', 'cancelled', 'rejected')
    when 'awaiting_deposit' then p_to in ('confirmed', 'quotation_sent', 'cancelled', 'rejected')
    when 'confirmed'        then p_to in ('completed', 'cancelled', 'rejected')
    else false  -- completed, cancelled, rejected are terminal
  end;
$$;

create or replace function private.enforce_booking_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'new' then
      raise exception 'booking_invalid_initial_status: new bookings start as "new"' using errcode = 'check_violation';
    end if;
  elsif new.status is distinct from old.status then
    if not public.booking_transition_allowed(old.status, new.status) then
      raise exception 'booking_invalid_transition: % -> %', old.status, new.status using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_bookings_transition before insert or update of status on public.bookings
  for each row execute function private.enforce_booking_transition();

create or replace function private.log_booking_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.booking_status_history (booking_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end;
$$;
create trigger trg_bookings_history after insert or update of status on public.bookings
  for each row execute function private.log_booking_status();

-- RLS --------------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.event_media enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.booking_notes enable row level security;
alter table public.booking_availability enable row level security;
alter table public.quotations enable row level security;

create policy public_read on public.events for select to anon, authenticated using (published);
create policy public_read on public.event_media for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_media.event_id));
create policy public_read on public.services for select to anon, authenticated using (active);

select private.add_staff_policy('public.events', 'events.manage');
select private.add_staff_policy('public.event_media', 'events.manage');
select private.add_staff_policy('public.services', 'content.manage');
select private.add_staff_policy('public.booking_availability', 'bookings.manage');
select private.add_staff_policy('public.quotations', 'quotations.manage');

-- bookings: owner reads; bookings.manage reads/updates; no client inserts or deletes
create policy bookings_select_own on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy bookings_select_staff on public.bookings for select to authenticated
  using ((select public.has_permission('bookings.manage')));
create policy bookings_update_staff on public.bookings for update to authenticated
  using ((select public.has_permission('bookings.manage')))
  with check ((select public.has_permission('bookings.manage')));

create policy booking_status_history_select_own on public.booking_status_history for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_status_history.booking_id and b.user_id = (select auth.uid())) and (select public.current_user_status()) = 'active');
create policy booking_status_history_select_staff on public.booking_status_history for select to authenticated
  using ((select public.has_permission('bookings.manage')));

create policy booking_notes_select_staff on public.booking_notes for select to authenticated
  using ((select public.has_permission('bookings.manage')));
create policy booking_notes_insert_staff on public.booking_notes for insert to authenticated
  with check ((select public.has_permission('bookings.manage')) and author_id = (select auth.uid()));

-- customers see quotations only once sent
create policy quotations_select_own on public.quotations for select to authenticated
  using (status <> 'draft' and (select public.current_user_status()) = 'active' and (
    user_id = (select auth.uid())
    or exists (select 1 from public.bookings b where b.id = quotations.booking_id and b.user_id = (select auth.uid()))));

revoke insert, delete on public.bookings from anon, authenticated;
revoke all on public.booking_status_history, public.booking_notes, public.quotations, public.booking_availability from anon;
revoke insert, update, delete on public.booking_status_history from authenticated;
revoke update, delete on public.booking_notes from authenticated;
revoke all on public.bookings from anon;

select private.attach_standard_triggers(t) from unnest(array[
  'public.events', 'public.event_media', 'public.services', 'public.bookings', 'public.booking_status_history',
  'public.booking_notes', 'public.booking_availability', 'public.quotations'
]::regclass[]) t;
