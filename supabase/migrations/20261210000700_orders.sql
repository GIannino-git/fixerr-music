-- =============================================================================
-- FIXERR MUSIC: 0700 carts, orders, payments, refunds, shipments, beat purchases,
-- digital downloads. All writes to orders/order_items/payments go through the
-- definer functions in 0800 (no direct client insert/update).
-- =============================================================================

create table public.carts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'active' check (status in ('active', 'converted', 'abandoned')),
  currency   char(3) not null default 'USD' check (private.is_supported_currency(currency)),
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index carts_one_active_per_user on public.carts (user_id) where status = 'active';

create table public.cart_items (
  id         uuid primary key default gen_random_uuid(),
  cart_id    uuid not null references public.carts(id) on delete cascade,
  kind       text not null check (kind in ('product', 'beat')),
  variant_id uuid references public.product_variants(id) on delete cascade,
  beat_id    uuid references public.beats(id) on delete cascade,
  license_id uuid references public.beat_licenses(id) on delete cascade,
  quantity   integer not null default 1 check (quantity between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_shape check (
    (kind = 'product' and variant_id is not null and beat_id is null and license_id is null)
    or (kind = 'beat' and variant_id is null and beat_id is not null and license_id is not null and quantity = 1))
);
create unique index cart_items_variant_unique on public.cart_items (cart_id, variant_id) where variant_id is not null;
create unique index cart_items_beat_unique on public.cart_items (cart_id, beat_id, license_id) where beat_id is not null;
create index cart_items_cart_idx on public.cart_items (cart_id);
create index cart_items_variant_idx on public.cart_items (variant_id);
create index cart_items_beat_idx on public.cart_items (beat_id);
create index cart_items_license_idx on public.cart_items (license_id);

create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  number             text not null unique check (number ~ '^FX-[0-9]{4}-[0-9A-F]{8}$'),
  user_id            uuid references public.profiles(id) on delete set null,
  email              text not null check (email = lower(email) and length(email) between 3 and 254),
  customer_name      text not null check (length(customer_name) between 1 and 120),
  phone              text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,32}$'),
  fulfillment        text not null check (fulfillment in ('pickup', 'local_delivery', 'international')),
  shipping_address   text check (shipping_address is null or length(shipping_address) <= 500),
  currency           char(3) not null check (private.is_supported_currency(currency)),
  exchange_rate      numeric(12, 6) not null default 1 check (exchange_rate > 0),  -- order currency per USD (a rate, not money)
  subtotal_usd_cents bigint not null check (subtotal_usd_cents >= 0),
  discount_usd_cents bigint not null default 0 check (discount_usd_cents >= 0),
  shipping_usd_cents bigint not null default 0 check (shipping_usd_cents >= 0),
  total_usd_cents    bigint not null check (total_usd_cents >= 0),
  total_cents        bigint not null check (total_cents >= 0),  -- in order currency
  discount_code      text,
  discount_code_id   uuid references public.discount_codes(id) on delete set null,
  payment_provider   text not null default 'manual' check (payment_provider ~ '^[a-z_]{2,30}$'),
  status             text not null default 'awaiting_payment'
                     check (status in ('awaiting_payment', 'payment_failed', 'paid', 'processing', 'ready_for_pickup',
                                       'shipped', 'completed', 'cancelled', 'refunded')),
  tracking           text check (tracking is null or length(tracking) <= 200),
  paid_at            timestamptz,
  cancelled_at       timestamptz,
  refunded_at        timestamptz,
  anonymised_at      timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint orders_discount_le_subtotal check (discount_usd_cents <= subtotal_usd_cents),
  constraint orders_total check (total_usd_cents = subtotal_usd_cents - discount_usd_cents + shipping_usd_cents),
  constraint orders_usd_rate check (currency <> 'USD' or (exchange_rate = 1 and total_cents = total_usd_cents)),
  constraint orders_address check (fulfillment = 'pickup' or shipping_address is not null or anonymised_at is not null)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_email_idx on public.orders (email);
create index orders_discount_code_idx on public.orders (discount_code_id);

alter table public.inventory_movements
  add constraint inventory_movements_order_fk foreign key (order_id) references public.orders(id)
  on delete set null deferrable initially deferred;

create table public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders(id) on delete cascade,
  kind           text not null check (kind in ('product', 'beat')),
  product_id     uuid references public.products(id) on delete set null,
  variant_id     uuid references public.product_variants(id) on delete set null,
  beat_id        uuid references public.beats(id) on delete set null,
  license_id     uuid references public.beat_licenses(id) on delete set null,
  name           text not null check (length(name) between 1 and 300),
  variant_name   text check (variant_name is null or length(variant_name) <= 80),
  unit_usd_cents bigint not null check (unit_usd_cents >= 0),
  quantity       integer not null check (quantity between 1 and 100),
  line_usd_cents bigint not null check (line_usd_cents >= 0),
  digital        boolean not null default false,
  file_path      text check (file_path is null or (file_path !~ '^/' and file_path !~ '\.\.')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint order_items_line check (line_usd_cents = unit_usd_cents * quantity)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);
create index order_items_beat_idx on public.order_items (beat_id);
create index order_items_license_idx on public.order_items (license_id);

-- Explicit allowed transitions (SEC-04). via = 'payment' (provider events) or 'staff'.
create table public.order_status_transitions (
  from_status text not null,
  to_status   text not null,
  via         text not null check (via in ('payment', 'staff')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (from_status, to_status, via)
);
insert into public.order_status_transitions (from_status, to_status, via) values
  ('awaiting_payment', 'paid', 'payment'), ('awaiting_payment', 'payment_failed', 'payment'), ('awaiting_payment', 'cancelled', 'payment'),
  -- a failed attempt may be retried and succeed; never cancelled/refunded -> paid
  ('payment_failed', 'paid', 'payment'), ('payment_failed', 'cancelled', 'payment'),
  ('paid', 'refunded', 'payment'), ('processing', 'refunded', 'payment'), ('ready_for_pickup', 'refunded', 'payment'),
  ('shipped', 'refunded', 'payment'), ('completed', 'refunded', 'payment'),
  ('awaiting_payment', 'paid', 'staff'),  -- manual provider only (bank transfer / pickup), enforced in function
  ('awaiting_payment', 'cancelled', 'staff'), ('payment_failed', 'cancelled', 'staff'),
  ('paid', 'processing', 'staff'), ('paid', 'ready_for_pickup', 'staff'), ('paid', 'shipped', 'staff'), ('paid', 'completed', 'staff'),
  ('processing', 'ready_for_pickup', 'staff'), ('processing', 'shipped', 'staff'), ('processing', 'completed', 'staff'),
  ('ready_for_pickup', 'completed', 'staff'), ('shipped', 'completed', 'staff'),
  ('paid', 'refunded', 'staff'), ('processing', 'refunded', 'staff'), ('ready_for_pickup', 'refunded', 'staff'),
  ('shipped', 'refunded', 'staff'), ('completed', 'refunded', 'staff');

create table public.payments (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid references public.orders(id) on delete restrict,
  order_number      text,
  subscription_id   uuid references public.subscriptions(id) on delete restrict,
  provider          text not null check (provider ~ '^[a-z_]{2,30}$'),
  provider_event_id text not null unique check (length(provider_event_id) between 6 and 200),  -- idempotency key
  type              text not null check (type in ('payment.succeeded', 'payment.failed', 'payment.refunded', 'payment.cancelled', 'manual.received')),
  amount_cents      bigint not null check (amount_cents >= 0),
  currency          char(3) not null check (private.is_supported_currency(currency)),
  result            text not null default 'processed' check (length(result) <= 80),
  raw               jsonb not null default '{}'::jsonb,
  recorded_by       uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint payments_target check (num_nonnulls(order_id, subscription_id) <= 1)
);
create index payments_order_idx on public.payments (order_id);
create index payments_subscription_idx on public.payments (subscription_id);
create index payments_recorded_by_idx on public.payments (recorded_by);
create index payments_created_idx on public.payments (created_at desc);

create table public.refunds (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete restrict,
  payment_id   uuid references public.payments(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  currency     char(3) not null check (private.is_supported_currency(currency)),
  reason       text not null check (length(reason) between 2 and 1000),
  status       text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'processed')),
  requested_by uuid references public.profiles(id) on delete set null default auth.uid(),
  approved_by  uuid references public.profiles(id) on delete set null,
  processed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint refunds_approval check (status in ('requested', 'rejected') or approved_by is not null)
);
create index refunds_order_idx on public.refunds (order_id);
create index refunds_payment_idx on public.refunds (payment_id);
create index refunds_requested_by_idx on public.refunds (requested_by);
create index refunds_approved_by_idx on public.refunds (approved_by);

create table public.shipments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  carrier         text check (carrier is null or length(carrier) <= 80),
  tracking_number text check (tracking_number is null or length(tracking_number) <= 200),
  status          text not null default 'pending' check (status in ('pending', 'shipped', 'delivered', 'returned')),
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index shipments_order_idx on public.shipments (order_id);

create table public.beat_purchases (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null unique references public.order_items(id) on delete restrict,
  order_id      uuid not null references public.orders(id) on delete restrict,
  beat_id       uuid not null references public.beats(id) on delete restrict,
  license_id    uuid not null references public.beat_licenses(id) on delete restrict,
  user_id       uuid references public.profiles(id) on delete set null,
  is_exclusive  boolean not null,
  status        text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  licensee_name text not null check (length(licensee_name) between 1 and 120),
  terms_snapshot text,  -- licence terms as sold
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- THE exclusivity guarantee: at most one pending/active exclusive purchase per beat.
create unique index beat_purchases_one_exclusive on public.beat_purchases (beat_id)
  where is_exclusive and status in ('pending', 'active');
create index beat_purchases_order_idx on public.beat_purchases (order_id);
create index beat_purchases_beat_idx on public.beat_purchases (beat_id);
create index beat_purchases_license_idx on public.beat_purchases (license_id);
create index beat_purchases_user_idx on public.beat_purchases (user_id);

create table public.digital_downloads (
  id             uuid primary key default gen_random_uuid(),
  order_item_id  uuid not null unique references public.order_items(id) on delete cascade,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  bucket         text not null default 'downloads' check (bucket = 'downloads'),
  file_path      text check (file_path is null or (file_path !~ '^/' and file_path !~ '\.\.')),
  max_downloads  integer not null default 10 check (max_downloads between 1 and 100),
  download_count integer not null default 0 check (download_count >= 0),
  expires_at     timestamptz,
  last_downloaded_at timestamptz,
  revoked_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint digital_downloads_cap check (download_count <= max_downloads)
);
create index digital_downloads_user_idx on public.digital_downloads (user_id);

-- Compatibility view
create view public.downloads with (security_invoker = true) as
  select d.id, d.order_item_id, d.user_id, oi.order_id, oi.name, d.download_count, d.max_downloads,
         d.expires_at, d.revoked_at, d.last_downloaded_at, d.created_at,
         (d.revoked_at is null and (d.expires_at is null or d.expires_at > now()) and d.download_count < d.max_downloads) as available
  from public.digital_downloads d
  join public.order_items oi on oi.id = d.order_item_id;
comment on view public.downloads is 'Compatibility view over digital_downloads (no file paths). RLS of the base tables applies.';

-- RLS --------------------------------------------------------------------------
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_transitions enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.shipments enable row level security;
alter table public.beat_purchases enable row level security;
alter table public.digital_downloads enable row level security;

create policy carts_own on public.carts for all to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy cart_items_own on public.cart_items for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_items.cart_id))
  with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.status = 'active'));

create policy orders_select_own on public.orders for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy orders_select_staff on public.orders for select to authenticated
  using ((select public.has_permission('orders.view')));

create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_items.order_id));

create policy order_status_transitions_read on public.order_status_transitions for select to authenticated
  using ((select public.has_permission('orders.view')));

create policy payments_select_own on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = payments.order_id and o.user_id = (select auth.uid()))
         and (select public.current_user_status()) = 'active');
create policy payments_select_finance on public.payments for select to authenticated
  using ((select public.has_permission('finance.view')));

create policy refunds_select_own on public.refunds for select to authenticated
  using (exists (select 1 from public.orders o where o.id = refunds.order_id and o.user_id = (select auth.uid()))
         and (select public.current_user_status()) = 'active');
create policy refunds_select_finance on public.refunds for select to authenticated
  using ((select public.has_permission('finance.view')) or (select public.has_permission('finance.refund')));
create policy refunds_insert_finance on public.refunds for insert to authenticated
  with check ((select public.has_permission('finance.refund')) and requested_by = (select auth.uid()) and status = 'requested');
create policy refunds_update_finance on public.refunds for update to authenticated
  using ((select public.has_permission('finance.refund')))
  with check ((select public.has_permission('finance.refund')) and (approved_by is null or approved_by = (select auth.uid())));

create policy shipments_select on public.shipments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = shipments.order_id));
create policy shipments_write_staff on public.shipments for insert to authenticated
  with check ((select public.has_permission('orders.manage')));
create policy shipments_update_staff on public.shipments for update to authenticated
  using ((select public.has_permission('orders.manage'))) with check ((select public.has_permission('orders.manage')));

create policy beat_purchases_select_own on public.beat_purchases for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy beat_purchases_select_staff on public.beat_purchases for select to authenticated
  using ((select public.has_permission('orders.view')) or (select public.has_permission('music.manage')));

create policy digital_downloads_select_own on public.digital_downloads for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy digital_downloads_select_staff on public.digital_downloads for select to authenticated
  using ((select public.has_permission('orders.view')));

-- Privileges: no direct client writes on order data; payments are written only by the definer functions,
-- not even by service_role directly (single transactional path, SEC-04).
revoke all on public.carts, public.cart_items, public.orders, public.order_items, public.payments, public.refunds,
  public.shipments, public.beat_purchases, public.digital_downloads, public.order_status_transitions from anon;
revoke insert, update, delete on public.orders, public.order_items, public.payments, public.beat_purchases,
  public.digital_downloads, public.order_status_transitions from authenticated;
revoke delete on public.refunds, public.shipments from authenticated;
revoke insert, update, delete, truncate on public.payments from service_role;
grant select on public.downloads to authenticated;
revoke all on public.downloads from anon;

select private.attach_standard_triggers(t) from unnest(array[
  'public.carts', 'public.cart_items', 'public.orders', 'public.order_items', 'public.order_status_transitions',
  'public.payments', 'public.refunds', 'public.shipments', 'public.beat_purchases', 'public.digital_downloads'
]::regclass[]) t;
