-- =============================================================================
-- FIXERR MUSIC: 0800 transactional order functions
--   create_order(p_order jsonb)                 service_role only
--   set_order_payment_status(...)               service_role only (webhooks); event + status in ONE transaction
--   staff_set_order_status(p_number, p_status, p_tracking)   staff (orders.manage; refunds need finance.refund)
--   register_download(p_order_item_id, p_user_id)            service_role only
-- Error messages start with a stable code the app can match: out_of_stock, beat_unavailable,
-- price_mismatch, discount_invalid, discount_exhausted, invalid_order, order_invalid_transition.
-- =============================================================================

create or replace function private.setting_json(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- plpgsql (late-bound): website_settings is created in migration 1000
  return (select value from public.website_settings where key = p_key);
end;
$$;

-- Applies a status change and all its side effects. Caller has already authorised.
create or replace function private.apply_order_status(p_order_id uuid, p_to text, p_via text, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
  it record;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'invalid_order: not found' using errcode = 'no_data_found'; end if;
  if not exists (select 1 from public.order_status_transitions t
                 where t.from_status = o.status and t.to_status = p_to and t.via = p_via) then
    raise exception 'order_invalid_transition: % -> % via %', o.status, p_to, p_via using errcode = 'check_violation';
  end if;

  if p_to = 'paid' then
    update public.beat_purchases set status = 'active' where order_id = o.id and status = 'pending';
    update public.beats b set status = 'sold_exclusive'
      from public.beat_purchases bp
     where bp.order_id = o.id and bp.is_exclusive and bp.status = 'active' and b.id = bp.beat_id;
    if o.user_id is not null then
      insert into public.digital_downloads (order_item_id, user_id, file_path, expires_at)
      select oi.id, o.user_id, oi.file_path, now() + interval '1 year'
        from public.order_items oi where oi.order_id = o.id and oi.digital
      on conflict (order_item_id) do nothing;
    end if;
    update public.orders set status = 'paid', paid_at = now() where id = o.id;

  elsif p_to = 'cancelled' then
    perform set_config('fixerr.movement_reason', 'cancellation', true);
    perform set_config('fixerr.movement_order_id', o.id::text, true);
    for it in select oi.variant_id, sum(oi.quantity)::int as qty
                from public.order_items oi
               where oi.order_id = o.id and oi.kind = 'product' and not oi.digital and oi.variant_id is not null
               group by oi.variant_id order by oi.variant_id loop
      update public.inventory set quantity = quantity + it.qty where variant_id = it.variant_id;
    end loop;
    perform set_config('fixerr.movement_reason', '', true);
    perform set_config('fixerr.movement_order_id', '', true);
    update public.beat_purchases set status = 'revoked' where order_id = o.id and status <> 'revoked';
    update public.digital_downloads d set revoked_at = now()
      from public.order_items oi where oi.order_id = o.id and d.order_item_id = oi.id and d.revoked_at is null;
    if o.discount_code_id is not null then
      update public.discount_codes set redemptions = greatest(redemptions - 1, 0) where id = o.discount_code_id;
    end if;
    update public.orders set status = 'cancelled', cancelled_at = now() where id = o.id;

  elsif p_to = 'refunded' then
    -- an exclusive beat that is refunded goes to 'hidden' for staff review (not silently back on sale)
    update public.beats b set status = 'hidden'
      from public.beat_purchases bp
     where bp.order_id = o.id and bp.is_exclusive and bp.status = 'active' and b.id = bp.beat_id;
    update public.beat_purchases set status = 'revoked' where order_id = o.id and status <> 'revoked';
    update public.digital_downloads d set revoked_at = now()
      from public.order_items oi where oi.order_id = o.id and d.order_item_id = oi.id and d.revoked_at is null;
    update public.orders set status = 'refunded', refunded_at = now() where id = o.id;

  else
    update public.orders set status = p_to where id = o.id;
  end if;

  perform private.audit(p_actor, 'order.status', 'orders', o.number,
    jsonb_build_object('from', o.status, 'to', p_to, 'via', p_via));
end;
$$;

-- -----------------------------------------------------------------------------
create or replace function public.create_order(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_number   text := p_order ->> 'number';
  v_user     uuid := nullif(p_order ->> 'user_id', '')::uuid;
  v_email    text := lower(btrim(coalesce(p_order ->> 'email', '')));
  v_currency text := coalesce(p_order ->> 'currency', 'USD');
  v_fulfil   text := p_order ->> 'fulfillment';
  v_items    jsonb := coalesce(p_order -> 'items', '[]'::jsonb);
  v_priced   jsonb := '[]'::jsonb;
  v_subtotal bigint := 0;
  v_discount bigint := 0;
  v_shipping bigint := 0;
  v_total    bigint;
  v_total_cur bigint;
  v_rate     numeric(12, 6) := 1;
  v_needs_shipping boolean := false;
  v_has_digital boolean := false;
  v_ship     jsonb;
  dc         public.discount_codes%rowtype;
  r          record;
  p          record;
  b          record;
  v_unit     bigint;
  v_used     int;
  v_item_id  uuid;
begin
  -- 1. shape validation --------------------------------------------------------
  if v_number is null or v_number !~ '^FX-[0-9]{4}-[0-9A-F]{8}$' then raise exception 'invalid_order: number'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_order: email'; end if;
  if v_fulfil not in ('pickup', 'local_delivery', 'international') then raise exception 'invalid_order: fulfillment'; end if;
  if v_currency not in ('USD', 'XCG') then raise exception 'invalid_order: currency'; end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) not between 1 and 50 then
    raise exception 'invalid_order: items';
  end if;
  if exists (select 1 from jsonb_array_elements(v_items) x
             where x ->> 'kind' not in ('product', 'beat')
                or (x ->> 'quantity') is null or (x ->> 'quantity')::int not between 1 and 20
                or (x ->> 'unit_usd_cents') is null or (x ->> 'unit_usd_cents')::bigint < 0) then
    raise exception 'invalid_order: item shape';
  end if;
  if v_user is not null and not exists (select 1 from public.profiles where id = v_user and status = 'active') then
    raise exception 'invalid_order: account not active';
  end if;

  perform set_config('fixerr.movement_reason', 'sale', true);
  perform set_config('fixerr.movement_order_id', v_order_id::text, true);

  -- 2. products: aggregate per variant, reprice from DB, atomic conditional decrement ---------
  for r in
    select (x ->> 'ref_id')::uuid as variant_id,
           sum((x ->> 'quantity')::int)::int as qty,
           array_agg(distinct (x ->> 'unit_usd_cents')::bigint) as client_units
      from jsonb_array_elements(v_items) x
     where x ->> 'kind' = 'product'
     group by 1
     order by 1  -- consistent lock order avoids deadlocks
  loop
    select v.id, v.name as variant_name, v.price_usd_cents as v_price, pr.id as product_id, pr.name, pr.price_usd_cents,
           pr.digital, pr.file_path
      into p
      from public.product_variants v join public.products pr on pr.id = v.product_id
     where v.id = r.variant_id and v.active and pr.active;
    if p.id is null then raise exception 'out_of_stock: item no longer available'; end if;
    v_unit := coalesce(p.v_price, p.price_usd_cents);
    if array_length(r.client_units, 1) <> 1 or r.client_units[1] <> v_unit then
      raise exception 'price_mismatch: % (client % vs catalogue %)', p.name, r.client_units, v_unit;
    end if;
    if p.digital then
      if r.qty <> 1 then raise exception 'invalid_order: digital items have quantity 1'; end if;
      v_has_digital := true;
    else
      v_needs_shipping := true;
      update public.inventory set quantity = quantity - r.qty
       where variant_id = r.variant_id and quantity >= r.qty;
      if not found then raise exception 'out_of_stock: % (%)', p.name, p.variant_name; end if;
    end if;
    v_subtotal := v_subtotal + v_unit * r.qty;
    v_priced := v_priced || jsonb_build_object('kind', 'product', 'product_id', p.product_id, 'variant_id', p.id,
      'name', p.name, 'variant_name', p.variant_name, 'unit', v_unit, 'qty', r.qty, 'digital', p.digital,
      'file_path', case when p.digital then p.file_path end);
  end loop;

  -- 3. beats: row lock, exclusivity, reprice ------------------------------------
  if exists (select 1 from jsonb_array_elements(v_items) x where x ->> 'kind' = 'beat'
             group by x ->> 'ref_id', x ->> 'license_id' having count(*) > 1) then
    raise exception 'invalid_order: duplicate beat licence';
  end if;
  for r in
    select (x ->> 'ref_id')::uuid as beat_id, (x ->> 'license_id')::uuid as license_id,
           (x ->> 'quantity')::int as qty, (x ->> 'unit_usd_cents')::bigint as client_unit
      from jsonb_array_elements(v_items) x
     where x ->> 'kind' = 'beat'
     order by 1, 2
  loop
    if r.license_id is null or r.qty <> 1 then raise exception 'invalid_order: beat line'; end if;
    select bt.id, bt.title, bt.status, bt.file_path, l.name as license_name, l.is_exclusive, l.terms, bp.price_usd_cents
      into b
      from public.beats bt
      join public.beat_prices bp on bp.beat_id = bt.id and bp.license_id = r.license_id
      join public.beat_licenses l on l.id = r.license_id and l.active
     where bt.id = r.beat_id
       for update of bt;  -- serialises concurrent purchases of the same beat
    if b.id is null or b.status <> 'available' then raise exception 'beat_unavailable: %', r.beat_id; end if;
    if exists (select 1 from public.beat_purchases x where x.beat_id = b.id and x.is_exclusive and x.status in ('pending', 'active')) then
      raise exception 'beat_unavailable: % is reserved or sold exclusively', b.title;
    end if;
    if b.is_exclusive and exists (select 1 from jsonb_array_elements(v_items) x
                                  where x ->> 'kind' = 'beat' and (x ->> 'ref_id')::uuid = b.id
                                    and (x ->> 'license_id')::uuid <> r.license_id) then
      raise exception 'beat_unavailable: exclusive licence cannot be combined with other licences of the same beat';
    end if;
    if r.client_unit <> b.price_usd_cents then
      raise exception 'price_mismatch: % (client % vs catalogue %)', b.title, r.client_unit, b.price_usd_cents;
    end if;
    v_has_digital := true;
    v_subtotal := v_subtotal + b.price_usd_cents;
    v_priced := v_priced || jsonb_build_object('kind', 'beat', 'beat_id', b.id, 'license_id', r.license_id,
      'name', b.title || ' — ' || b.license_name || ' licence', 'unit', b.price_usd_cents, 'qty', 1, 'digital', true,
      'file_path', b.file_path, 'is_exclusive', b.is_exclusive, 'terms', b.terms);
  end loop;

  if v_has_digital and v_user is null then
    raise exception 'invalid_order: digital items require an account';
  end if;

  -- 4. shipping from settings (defaults mirror src/config/site.ts) -----------------
  v_ship := coalesce(private.setting_json('shipping'), '{}'::jsonb);
  if v_needs_shipping then
    if v_fulfil = 'pickup' and not coalesce((v_ship ->> 'localPickup')::boolean, true) then
      raise exception 'invalid_order: local pickup not available';
    elsif v_fulfil = 'local_delivery' then
      v_shipping := round(coalesce((v_ship ->> 'localDeliveryUsd')::numeric, 0) * 100)::bigint;
    elsif v_fulfil = 'international' then
      if not coalesce((v_ship ->> 'shipsInternationally')::boolean, false) then
        raise exception 'invalid_order: international shipping not available';
      end if;
      v_shipping := round(coalesce((v_ship ->> 'internationalShippingUsd')::numeric, 0) * 100)::bigint;
    end if;
  end if;

  -- 5. discount: validate under row lock, atomic capped increment ---------------------
  if nullif(p_order ->> 'discount_code', '') is not null then
    select * into dc from public.discount_codes where code = upper(p_order ->> 'discount_code') for update;
    if dc.id is null or not dc.active
       or (dc.starts_at is not null and dc.starts_at > now())
       or (dc.ends_at is not null and dc.ends_at < now())
       or (dc.min_subtotal_cents is not null and v_subtotal < dc.min_subtotal_cents) then
      raise exception 'discount_invalid: %', p_order ->> 'discount_code';
    end if;
    if dc.per_customer_limit is not null then
      select count(*) into v_used from public.orders o
       where o.discount_code_id = dc.id and o.status <> 'cancelled'
         and (o.email = v_email or (v_user is not null and o.user_id = v_user));
      if v_used >= dc.per_customer_limit then raise exception 'discount_exhausted: per-customer limit'; end if;
    end if;
    update public.discount_codes set redemptions = redemptions + 1
     where id = dc.id and (max_redemptions is null or redemptions < max_redemptions);
    if not found then raise exception 'discount_exhausted: %', dc.code; end if;
    v_discount := least(v_subtotal, case when dc.type = 'percent' then round(v_subtotal * dc.value / 100.0)::bigint else dc.value end);
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_shipping);
  if v_currency = 'XCG' then
    v_rate := coalesce((private.setting_json('currency') ->> 'xcgPerUsd')::numeric, 1.79);
  end if;
  v_total_cur := round(v_total * v_rate)::bigint;

  -- 6. client totals must match the server's (tampering => reject) -------------------
  if coalesce((p_order ->> 'subtotal_usd_cents')::bigint, -1) <> v_subtotal
     or coalesce((p_order ->> 'discount_usd_cents')::bigint, 0) <> v_discount
     or coalesce((p_order ->> 'shipping_usd_cents')::bigint, 0) <> v_shipping
     or coalesce((p_order ->> 'total_usd_cents')::bigint, -1) <> v_total
     or coalesce((p_order ->> 'total_cents')::bigint, -1) <> v_total_cur
     or ((p_order ->> 'exchange_rate') is not null and (p_order ->> 'exchange_rate')::numeric <> v_rate) then
    raise exception 'price_mismatch: totals (server subtotal %, discount %, shipping %, total %, total_cur %)',
      v_subtotal, v_discount, v_shipping, v_total, v_total_cur;
  end if;

  -- 7. persist ----------------------------------------------------------------
  insert into public.orders (id, number, user_id, email, customer_name, phone, fulfillment, shipping_address, currency,
    exchange_rate, subtotal_usd_cents, discount_usd_cents, shipping_usd_cents, total_usd_cents, total_cents,
    discount_code, discount_code_id, payment_provider, status)
  values (v_order_id, v_number, v_user, v_email, left(coalesce(p_order ->> 'customer_name', ''), 120),
    nullif(p_order ->> 'phone', ''), v_fulfil, nullif(p_order ->> 'shipping_address', ''), v_currency, v_rate,
    v_subtotal, v_discount, v_shipping, v_total, v_total_cur, dc.code, dc.id,
    coalesce(nullif(p_order ->> 'payment_provider', ''), 'manual'), 'awaiting_payment');

  for r in select x from jsonb_array_elements(v_priced) x loop
    insert into public.order_items (order_id, kind, product_id, variant_id, beat_id, license_id, name, variant_name,
      unit_usd_cents, quantity, line_usd_cents, digital, file_path)
    values (v_order_id, r.x ->> 'kind', (r.x ->> 'product_id')::uuid, (r.x ->> 'variant_id')::uuid,
      (r.x ->> 'beat_id')::uuid, (r.x ->> 'license_id')::uuid, r.x ->> 'name', r.x ->> 'variant_name',
      (r.x ->> 'unit')::bigint, (r.x ->> 'qty')::int, (r.x ->> 'unit')::bigint * (r.x ->> 'qty')::int,
      (r.x ->> 'digital')::boolean, r.x ->> 'file_path')
    returning id into v_item_id;
    if r.x ->> 'kind' = 'beat' then
      -- unique partial index beat_purchases_one_exclusive is the final guard
      insert into public.beat_purchases (order_item_id, order_id, beat_id, license_id, user_id, is_exclusive, licensee_name, terms_snapshot)
      values (v_item_id, v_order_id, (r.x ->> 'beat_id')::uuid, (r.x ->> 'license_id')::uuid, v_user,
              (r.x ->> 'is_exclusive')::boolean, left(coalesce(p_order ->> 'customer_name', 'Licensee'), 120), r.x ->> 'terms');
    end if;
  end loop;

  perform set_config('fixerr.movement_reason', '', true);
  perform set_config('fixerr.movement_order_id', '', true);
  perform private.audit(v_user, 'order.created', 'orders', v_number, jsonb_build_object('total_usd_cents', v_total, 'currency', v_currency));

  return jsonb_build_object('order_id', v_order_id, 'number', v_number, 'status', 'awaiting_payment',
    'subtotal_usd_cents', v_subtotal, 'discount_usd_cents', v_discount, 'shipping_usd_cents', v_shipping,
    'total_usd_cents', v_total, 'total_cents', v_total_cur, 'currency', v_currency);
exception
  when unique_violation then
    if sqlerrm like '%beat_purchases_one_exclusive%' then
      raise exception 'beat_unavailable: exclusive licence already reserved';
    end if;
    raise;
end;
$$;

-- -----------------------------------------------------------------------------
-- Payment provider events (webhooks). Records the event and applies the status
-- change in ONE transaction; a duplicate provider_event_id is a no-op.
-- Business rejections (amount mismatch, disallowed transition) are recorded with a
-- result code and do not change the order; unexpected errors roll back everything.
create or replace function public.set_order_payment_status(
  p_number text, p_status text, p_provider text, p_provider_event_id text,
  p_amount_cents bigint, p_currency text, p_raw jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
  v_payment_id uuid;
  v_result text := 'processed';
  v_type text;
begin
  if p_status not in ('paid', 'payment_failed', 'refunded', 'cancelled') then
    raise exception 'invalid_status: %', p_status using errcode = 'check_violation';
  end if;
  v_type := case p_status when 'paid' then 'payment.succeeded' when 'payment_failed' then 'payment.failed'
                          when 'refunded' then 'payment.refunded' else 'payment.cancelled' end;
  select * into o from public.orders where number = p_number for update;

  insert into public.payments (order_id, order_number, provider, provider_event_id, type, amount_cents, currency, raw, result)
  values (o.id, p_number, p_provider, p_provider_event_id, v_type, p_amount_cents, p_currency, coalesce(p_raw, '{}'::jsonb), 'pending')
  on conflict (provider_event_id) do nothing
  returning id into v_payment_id;
  if v_payment_id is null then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if o.id is null then
    v_result := 'ignored:unknown_order';
  elsif p_currency <> o.currency then
    v_result := 'ignored:currency_mismatch';
  elsif p_status in ('paid', 'payment_failed', 'refunded') and p_amount_cents <> o.total_cents then
    v_result := 'ignored:amount_mismatch';  -- partial refunds are recorded by finance staff in refunds
  elsif p_status = 'cancelled' and p_amount_cents not in (0, o.total_cents) then
    v_result := 'ignored:amount_mismatch';
  elsif o.status = p_status then
    v_result := 'ignored:already_' || p_status;
  elsif not exists (select 1 from public.order_status_transitions t
                    where t.from_status = o.status and t.to_status = p_status and t.via = 'payment') then
    v_result := 'ignored:transition_' || o.status || '_to_' || p_status;
  else
    perform private.apply_order_status(o.id, p_status, 'payment', null);
  end if;

  update public.payments set result = v_result where id = v_payment_id;
  return jsonb_build_object('status', case when v_result = 'processed' then 'processed' else 'ignored' end,
                            'reason', nullif(v_result, 'processed'),
                            'order_status', (select status from public.orders where id = o.id));
end;
$$;

-- -----------------------------------------------------------------------------
create or replace function public.staff_set_order_status(p_number text, p_status text, p_tracking text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
  v_actor uuid := auth.uid();
begin
  if not public.has_permission('orders.manage') then
    raise exception 'forbidden: orders.manage required' using errcode = 'insufficient_privilege';
  end if;
  if p_status = 'refunded' and not public.has_permission('finance.refund') then
    raise exception 'forbidden: finance.refund required' using errcode = 'insufficient_privilege';
  end if;
  select * into o from public.orders where number = p_number for update;
  if o.id is null then raise exception 'invalid_order: not found' using errcode = 'no_data_found'; end if;
  if p_status = 'paid' and o.payment_provider <> 'manual' then
    raise exception 'forbidden: only manual-provider orders can be marked paid by staff' using errcode = 'insufficient_privilege';
  end if;

  if p_tracking is not null then
    update public.orders set tracking = left(p_tracking, 200) where id = o.id;
  end if;
  if o.status = p_status then
    return jsonb_build_object('status', 'unchanged', 'order_status', o.status);
  end if;

  if p_status = 'paid' then
    insert into public.payments (order_id, order_number, provider, provider_event_id, type, amount_cents, currency, recorded_by)
    values (o.id, o.number, 'manual', 'manual:' || o.number || ':' || gen_random_uuid(), 'manual.received', o.total_cents, o.currency, v_actor);
  end if;
  perform private.apply_order_status(o.id, p_status, 'staff', v_actor);
  if p_status = 'shipped' then
    insert into public.shipments (order_id, tracking_number, status, shipped_at)
    values (o.id, nullif(p_tracking, ''), 'shipped', now());
  end if;
  return jsonb_build_object('status', 'processed', 'order_status', p_status);
end;
$$;

-- Download accounting for the signed-URL route (service role).
create or replace function public.register_download(p_order_item_id uuid, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.digital_downloads%rowtype;
begin
  update public.digital_downloads
     set download_count = download_count + 1, last_downloaded_at = now()
   where order_item_id = p_order_item_id and user_id = p_user_id and revoked_at is null
     and (expires_at is null or expires_at > now()) and download_count < max_downloads
  returning * into d;
  if d.id is null or d.file_path is null then return null; end if;
  return d.file_path;
end;
$$;

-- Prevent putting a beat back on sale while an exclusive purchase is pending/active.
create or replace function private.beats_guard_exclusive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'available' and old.status is distinct from 'available'
     and exists (select 1 from public.beat_purchases bp where bp.beat_id = new.id and bp.is_exclusive and bp.status in ('pending', 'active')) then
    raise exception 'beat_unavailable: an exclusive licence is reserved or sold for this beat' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger trg_beats_guard_exclusive before update of status on public.beats
  for each row execute function private.beats_guard_exclusive();

revoke execute on function public.create_order(jsonb), public.register_download(uuid, uuid),
  public.set_order_payment_status(text, text, text, text, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb), public.register_download(uuid, uuid),
  public.set_order_payment_status(text, text, text, text, bigint, text, jsonb) to service_role;
revoke execute on function public.staff_set_order_status(text, text, text) from public, anon;
grant execute on function public.staff_set_order_status(text, text, text) to authenticated;
