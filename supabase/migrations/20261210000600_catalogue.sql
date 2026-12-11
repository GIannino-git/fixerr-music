-- =============================================================================
-- FIXERR MUSIC: 0600 store catalogue and beat marketplace catalogue
-- Catalogue prices are USD minor units (bigint cents). XCG is derived at checkout.
-- =============================================================================

create table public.product_categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9_]+$' and length(slug) <= 40),
  name       text not null check (length(name) between 2 and 80),
  sort_order integer not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.product_categories (slug, name, sort_order) values
  ('tshirt', 'T-shirts', 10), ('hoodie', 'Hoodies', 20), ('cap', 'Caps', 30),
  ('accessory', 'Accessories', 40), ('limited', 'Limited edition', 50), ('digital', 'Digital', 60);

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name            text not null check (length(name) between 2 and 160),
  -- FK to product_categories.slug keeps the app's text column working
  category        text not null references public.product_categories(slug) on update cascade,
  description     text check (description is null or length(description) <= 5000),
  images          text[] not null default '{}',
  price_usd_cents bigint not null check (price_usd_cents >= 0),
  currency        char(3) not null default 'USD' check (currency = 'USD'),
  limited_edition boolean not null default false,
  digital         boolean not null default false,
  file_path       text check (file_path is null or (file_path !~ '^/' and file_path !~ '\.\.' and file_path !~ '^https?:')),
  active          boolean not null default false,
  is_placeholder  boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint products_digital_file check (not digital or not active or file_path is not null)
);
create index products_category_idx on public.products (category);
create index products_active_idx on public.products (active, created_at desc);

create table public.product_variants (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.products(id) on delete cascade,
  name            text not null check (length(name) between 1 and 80),
  sku             text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9._-]{1,39}$'),
  price_usd_cents bigint check (price_usd_cents is null or price_usd_cents >= 0),  -- null = product price
  currency        char(3) not null default 'USD' check (currency = 'USD'),
  active          boolean not null default true,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (product_id, name)
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);

create table public.inventory (
  id                  uuid primary key default gen_random_uuid(),
  variant_id          uuid not null unique references public.product_variants(id) on delete cascade,
  quantity            integer not null default 0 check (quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.inventory_movements (
  id          uuid primary key default gen_random_uuid(),
  variant_id  uuid not null references public.product_variants(id) on delete cascade,
  delta       integer not null check (delta <> 0),
  quantity_after integer not null check (quantity_after >= 0),
  reason      text not null check (reason in ('initial', 'restock', 'adjustment', 'sale', 'cancellation', 'return', 'damage')),
  order_id    uuid,  -- FK added in 0700 once orders exists
  note        text check (note is null or length(note) <= 500),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.inventory_movements is 'Append-only stock ledger. Written automatically by a trigger on inventory.quantity.';
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_order_idx on public.inventory_movements (order_id);
create index inventory_movements_created_by_idx on public.inventory_movements (created_by);

-- Every quantity change is logged. Order functions set fixerr.movement_reason /
-- fixerr.movement_order_id (transaction-local) before touching stock.
create or replace function private.log_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta int := new.quantity - case when tg_op = 'INSERT' then 0 else old.quantity end;
  v_reason text := nullif(current_setting('fixerr.movement_reason', true), '');
  v_order text := nullif(current_setting('fixerr.movement_order_id', true), '');
begin
  if v_delta = 0 then return new; end if;
  if v_reason is null then
    v_reason := case when tg_op = 'INSERT' then 'initial' when v_delta > 0 then 'restock' else 'adjustment' end;
  end if;
  insert into public.inventory_movements (variant_id, delta, quantity_after, reason, order_id, created_by)
  values (new.variant_id, v_delta, new.quantity, v_reason, v_order::uuid, auth.uid());
  return new;
end;
$$;
create trigger trg_inventory_movement after insert or update of quantity on public.inventory
  for each row execute function private.log_inventory_movement();

create table public.beat_licenses (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique check (key in ('basic_mp3', 'premium_wav', 'trackout', 'unlimited', 'exclusive')),
  name         text not null check (length(name) between 2 and 80),
  deliverables text check (deliverables is null or length(deliverables) <= 500),
  terms        text check (terms is null or length(terms) <= 50000),
  is_exclusive boolean not null default false,
  active       boolean not null default false,
  sort_order   integer not null default 0,
  is_placeholder boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint beat_licenses_exclusive_key check (is_exclusive = (key = 'exclusive'))
);

create table public.beats (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title       text not null check (length(title) between 1 and 160),
  cover_url   text check (cover_url is null or cover_url ~ '^(https://|/)'),
  preview_url text check (preview_url is null or preview_url ~ '^(https://|/)'),
  file_path   text check (file_path is null or (file_path !~ '^/' and file_path !~ '\.\.' and file_path !~ '^https?:')),
  bpm         integer not null check (bpm between 40 and 300),
  musical_key text check (musical_key is null or length(musical_key) <= 20),
  genre       text check (genre is null or length(genre) <= 60),
  mood        text check (mood is null or length(mood) <= 60),
  producer    text check (producer is null or length(producer) <= 120),
  status      text not null default 'hidden' check (status in ('available', 'hidden', 'sold_exclusive')),
  is_placeholder boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index beats_status_idx on public.beats (status, created_at desc);

create table public.beat_prices (
  id              uuid primary key default gen_random_uuid(),
  beat_id         uuid not null references public.beats(id) on delete cascade,
  license_id      uuid not null references public.beat_licenses(id) on delete restrict,
  price_usd_cents bigint not null check (price_usd_cents > 0),
  currency        char(3) not null default 'USD' check (currency = 'USD'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (beat_id, license_id)
);
create index beat_prices_license_idx on public.beat_prices (license_id);

create table public.discount_codes (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,40}$'),
  type               text not null check (type in ('percent', 'fixed')),
  value              bigint not null,  -- percent: 1..100; fixed: USD cents
  currency           char(3) not null default 'USD' check (currency = 'USD'),
  active             boolean not null default false,
  starts_at          timestamptz,
  ends_at            timestamptz,
  min_subtotal_cents bigint check (min_subtotal_cents is null or min_subtotal_cents >= 0),
  max_redemptions    integer check (max_redemptions is null or max_redemptions > 0),
  per_customer_limit integer check (per_customer_limit is null or per_customer_limit > 0),
  redemptions        integer not null default 0 check (redemptions >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint discount_codes_value check ((type = 'percent' and value between 1 and 100) or (type = 'fixed' and value > 0)),
  constraint discount_codes_window check (ends_at is null or starts_at is null or ends_at > starts_at),
  constraint discount_codes_cap check (max_redemptions is null or redemptions <= max_redemptions)
);

-- RLS --------------------------------------------------------------------------
alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.beat_licenses enable row level security;
alter table public.beats enable row level security;
alter table public.beat_prices enable row level security;
alter table public.discount_codes enable row level security;

create policy public_read on public.product_categories for select to anon, authenticated using (active);
create policy public_read on public.products for select to anon, authenticated using (active);
create policy public_read on public.product_variants for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_variants.product_id));
create policy public_read on public.inventory for select to anon, authenticated
  using (exists (select 1 from public.product_variants v where v.id = inventory.variant_id));
create policy public_read on public.beat_licenses for select to anon, authenticated using (active);
-- app lists beats with status <> 'hidden' (sold_exclusive stays visible as "sold")
create policy public_read on public.beats for select to anon, authenticated using (status <> 'hidden');
create policy public_read on public.beat_prices for select to anon, authenticated
  using (exists (select 1 from public.beats b where b.id = beat_prices.beat_id)
         and exists (select 1 from public.beat_licenses l where l.id = beat_prices.license_id));

select private.add_staff_policy('public.product_categories', 'store.manage');
select private.add_staff_policy('public.products', 'store.manage');
select private.add_staff_policy('public.product_variants', 'store.manage');
select private.add_staff_policy('public.inventory', 'store.manage');
select private.add_staff_policy('public.discount_codes', 'store.manage');
-- matrix: beats belong to music.manage
select private.add_staff_policy('public.beats', 'music.manage');
select private.add_staff_policy('public.beat_prices', 'music.manage');
select private.add_staff_policy('public.beat_licenses', 'music.manage');

create policy inventory_movements_select_staff on public.inventory_movements for select to authenticated
  using ((select public.has_permission('store.manage')) or (select public.has_permission('finance.view')));

revoke all on public.discount_codes, public.inventory_movements from anon;
revoke insert, update, delete on public.inventory_movements from authenticated;

-- status 'sold_exclusive' is set only by the order functions (no manual flip back to available
-- while an exclusive purchase is active is enforced in 0800).
select private.attach_standard_triggers(t) from unnest(array[
  'public.product_categories', 'public.products', 'public.product_variants', 'public.inventory', 'public.inventory_movements',
  'public.beat_licenses', 'public.beats', 'public.beat_prices', 'public.discount_codes'
]::regclass[]) t;
