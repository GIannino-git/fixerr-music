-- =============================================================================
-- FIXERR MUSIC: RLS, RBAC and transaction tests (LOCAL STACK ONLY)
-- Run:  psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Everything runs inside ONE transaction that is rolled back at the end.
-- Each assertion is a DO block that raises 'FAIL: ...' (aborting the run, non-zero exit)
-- or emits NOTICE 'PASS: ...'.
-- Test identities (fake, *.example.test):
--   A  aaaaaaaa-...-0001 customer        B  bbbbbbbb-...-0002 customer
--   V  cccccccc-...-0003 VIP member      X  dddddddd-...-0004 customer (suspended later)
--   SA 5a000000-...-0010 super_admin     AD ad000000-...-0011 admin
--   CM c0000000-...-0012 content_manager BM b0000000-...-0013 booking_manager
--   SM 50000000-...-0014 store_manager   FM f0000000-...-0015 finance_manager
--   NW e0000000-...-0016 invitee         S2 5a000000-...-0017 second super_admin candidate
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null
set client_min_messages = notice;
begin;

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres)
-- ---------------------------------------------------------------------------
create schema test_h;
-- expect(sql, pattern): runs sql, asserts it raises an error whose SQLSTATE or message matches pattern
create function test_h.expect_error(p_sql text, p_pattern text, p_label text) returns void language plpgsql as $$
declare v_ok boolean := false; v_msg text;
begin
  begin
    execute p_sql;
    v_msg := 'no error';
  exception when others then
    v_msg := sqlstate || ' ' || sqlerrm;
    v_ok := v_msg ~* p_pattern;
  end;
  if not v_ok then raise exception 'FAIL: % (expected /%/, got: %)', p_label, p_pattern, v_msg; end if;
  raise notice 'PASS: %', p_label;
end $$;
create function test_h.expect_count(p_sql text, p_expected bigint, p_label text) returns void language plpgsql as $$
declare v bigint;
begin
  execute 'select count(*) from (' || p_sql || ') q' into v;
  if v is distinct from p_expected then raise exception 'FAIL: % (expected %, got %)', p_label, p_expected, v; end if;
  raise notice 'PASS: %', p_label;
end $$;
create function test_h.expect_true(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FAIL: %', p_label; end if;
  raise notice 'PASS: %', p_label;
end $$;
grant usage on schema test_h to anon, authenticated, service_role;
grant execute on all functions in schema test_h to anon, authenticated, service_role;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@example.test',  now(), '{"display_name":"Cust A","role":"super_admin"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@example.test',  now(), '{"display_name":"Cust B"}', 'authenticated', 'authenticated'),
  ('cccccccc-0000-4000-8000-000000000003', 'v@example.test',  now(), '{"display_name":"Vip V"}', 'authenticated', 'authenticated'),
  ('dddddddd-0000-4000-8000-000000000004', 'x@example.test',  now(), '{}', 'authenticated', 'authenticated'),
  ('5a000000-0000-4000-8000-000000000010', 'sa@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('ad000000-0000-4000-8000-000000000011', 'ad@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-000000000012', 'cm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-000000000013', 'bm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('50000000-0000-4000-8000-000000000014', 'sm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('f0000000-0000-4000-8000-000000000015', 'fm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('e0000000-0000-4000-8000-000000000016', 'nw@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('5a000000-0000-4000-8000-000000000017', 's2@example.test', now(), '{}', 'authenticated', 'authenticated');

-- T01 sign-up trigger: profile + registered_user only; metadata role ignored
select test_h.expect_count($$select 1 from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' and display_name = 'Cust A' and status = 'active'$$, 1, 'T01a sign-up creates profile');
select test_h.expect_count($$select role_key from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 1, 'T01b sign-up grants exactly one role');
select test_h.expect_count($$select 1 from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and role_key = 'super_admin'$$, 0, 'T01c metadata role "super_admin" ignored');

-- Staff roles (fixture shortcut as postgres; the first super_admin via the provisioning function)
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select public.provision_super_admin('SA@example.test');
reset role;
insert into public.user_roles (user_id, role_key) values
  ('ad000000-0000-4000-8000-000000000011', 'admin'),
  ('c0000000-0000-4000-8000-000000000012', 'content_manager'),
  ('b0000000-0000-4000-8000-000000000013', 'booking_manager'),
  ('50000000-0000-4000-8000-000000000014', 'store_manager'),
  ('f0000000-0000-4000-8000-000000000015', 'finance_manager');

-- VIP subscription
insert into public.subscriptions (user_id, plan_id, status, current_period_start, current_period_end)
select 'cccccccc-0000-4000-8000-000000000003', id, 'active', now() - interval '1 day', now() + interval '29 days'
  from public.membership_plans where key = 'vip';

-- Private rows for A and B
insert into public.user_addresses (user_id, recipient_name, line1, city, country_code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Cust A', 'Test street 1', 'Test city', 'CW'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Cust B', 'Test street 2', 'Test city', 'CW');
insert into public.bookings (id, user_id, customer_name, email, event_type, event_date, event_location, requested_service) values
  ('0b000000-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'Cust A', 'a@example.test', 'private', current_date + 60, 'Test location', 'dj_set'),
  ('0b000000-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'Cust B', 'b@example.test', 'club', current_date + 90, 'Test location', 'live_performance');
insert into public.orders (id, number, user_id, email, customer_name, fulfillment, currency, subtotal_usd_cents, total_usd_cents, total_cents) values
  ('00000000-0000-4000-8000-0000000000a2', 'FX-2612-AAAAAAAA', 'aaaaaaaa-0000-4000-8000-000000000001', 'a@example.test', 'Cust A', 'pickup', 'USD', 3000, 3000, 3000),
  ('00000000-0000-4000-8000-0000000000b2', 'FX-2612-BBBBBBBB', 'bbbbbbbb-0000-4000-8000-000000000002', 'b@example.test', 'Cust B', 'pickup', 'USD', 3000, 3000, 3000);
insert into public.order_items (order_id, kind, name, unit_usd_cents, quantity, line_usd_cents) values
  ('00000000-0000-4000-8000-0000000000a2', 'product', 'Test item', 3000, 1, 3000),
  ('00000000-0000-4000-8000-0000000000b2', 'product', 'Test item', 3000, 1, 3000);
insert into public.quotations (number, booking_id, user_id, customer_name, email, status, subtotal_cents, total_cents) values
  ('Q-2612-BBBB01', '0b000000-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'Cust B', 'b@example.test', 'sent', 100000, 100000),
  ('Q-2612-AAAA01', '0b000000-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'Cust A', 'a@example.test', 'draft', 50000, 50000);
insert into public.website_settings (key, value) values ('integrations', '{"provider":"placeholder"}');
insert into storage.objects (bucket_id, name) values ('downloads', 'beats/test.zip'), ('member-media', 'vip/test.mp3');

-- ---------------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true((select count(*) from public.releases) > 0, 'T10 anon reads published public releases');
select test_h.expect_count($$select 1 from public.releases where published = false$$, 0, 'T11 anon cannot read draft releases');
select test_h.expect_count($$select 1 from public.releases where visibility <> 'public'$$, 0, 'T12 anon cannot read VIP-visibility releases');
select test_h.expect_count($$select 1 from public.tracks t join public.releases r on r.id = t.release_id where r.slug = 'placeholder-draft'$$, 0, 'T13 anon cannot read tracks of drafts');
select test_h.expect_error($$select * from public.orders$$, '42501', 'T14 anon has no access to orders');
select test_h.expect_error($$select * from public.bookings$$, '42501', 'T15 anon has no access to bookings');
select test_h.expect_error($$select * from public.profiles$$, '42501', 'T16 anon has no access to profiles');
select test_h.expect_count($$select 1 from public.audit_logs$$, 0, 'T17 anon reads no audit_logs');
select test_h.expect_count($$select 1 from public.exclusive_content$$, 0, 'T18 anon reads no exclusive_content bodies');
select test_h.expect_true((select count(*) from public.exclusive_content_index) = 2, 'T19 anon reads exclusive teasers via exclusive_content_index');
select test_h.expect_count($$select 1 from public.website_settings where key = 'integrations'$$, 0, 'T20 anon cannot read non-public settings');
select test_h.expect_true((select count(*) from public.website_settings where key = 'page:about') = 1, 'T21 anon reads public settings');
select test_h.expect_true((select count(*) from public.memberships) = 3, 'T22 anon reads memberships compatibility view');
select test_h.expect_count($$select 1 from storage.objects where bucket_id in ('downloads', 'member-media', 'private-uploads')$$, 0, 'T23 anon cannot list private bucket objects');
select test_h.expect_error($$insert into public.contact_messages (kind, name, email, subject, message) values ('general', 'x', 'x@example.test', 's', 'm')$$, '42501', 'T24 anon cannot insert contact messages directly');
select test_h.expect_error($$select public.create_order('{}'::jsonb)$$, '42501', 'T25 anon cannot call create_order');
select test_h.expect_error($$select public.rate_limit_hit('k', 1, 60)$$, '42501', 'T26 anon cannot call rate_limit_hit');
select test_h.expect_error($$select 1 from public.discount_codes$$, '42501', 'T27 anon cannot enumerate discount codes');
reset role;

-- ---------------------------------------------------------------------------
-- Customer A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.orders$$, 1, 'T30 A sees exactly own order');
select test_h.expect_count($$select 1 from public.orders where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, 0, 'T31 A cannot read B orders');
select test_h.expect_count($$select 1 from public.order_items oi join public.orders o on o.id = oi.order_id where o.number = 'FX-2612-BBBBBBBB'$$, 0, 'T32 A cannot read B order items');
select test_h.expect_count($$select 1 from public.bookings where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, 0, 'T33 A cannot read B bookings');
select test_h.expect_count($$select 1 from public.bookings$$, 1, 'T34 A reads own booking');
select test_h.expect_count($$select 1 from public.user_addresses where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, 0, 'T35 A cannot read B addresses');
select test_h.expect_count($$select 1 from public.quotations$$, 0, 'T36 A cannot read own DRAFT quotation nor B quotation');
select test_h.expect_count($$select 1 from public.profiles$$, 1, 'T37 A reads only own profile');
select test_h.expect_error($$update public.profiles set status = 'active' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, '42501', 'T38 A cannot change own status column');
do $$ begin
  update public.profiles set display_name = 'Hacked' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
  update public.profiles set display_name = 'Cust A2' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
end $$;
select test_h.expect_count($$select 1 from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' and display_name = 'Cust A2'$$, 1, 'T39 A updates own display_name (and not B''s, checked below)');
select test_h.expect_error($$select public.assign_role('aaaaaaaa-0000-4000-8000-000000000001', 'super_admin')$$, 'forbidden', 'T40 customer cannot call assign_role (self)');
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'content_manager')$$, 'forbidden', 'T41 customer cannot call assign_role (other)');
select test_h.expect_error($$insert into public.user_roles (user_id, role_key) values ('aaaaaaaa-0000-4000-8000-000000000001', 'admin')$$, '42501', 'T42 customer cannot insert user_roles');
select test_h.expect_count($$select 1 from public.audit_logs$$, 0, 'T43 customer cannot read audit_logs');
select test_h.expect_error($$select public.write_audit_log_as(null, 'x', 'y', null, '{}'::jsonb)$$, '42501', 'T44 customer cannot forge audit actor');
select test_h.expect_error($$insert into public.audit_logs (action, entity) values ('fake', 'x')$$, '42501', 'T45 customer cannot insert audit_logs directly');
select test_h.expect_error($$select public.create_order('{}'::jsonb)$$, '42501', 'T46 customer cannot call create_order directly');
select test_h.expect_error($$select public.set_order_payment_status('FX-2612-AAAAAAAA', 'paid', 'manual', 'evt_forged_1', 3000, 'USD', '{}')$$, '42501', 'T47 customer cannot mark own order paid');
select test_h.expect_error($$select public.provision_super_admin('a@example.test', true)$$, '42501', 'T48 customer cannot call provision_super_admin');
select test_h.expect_count($$select 1 from public.exclusive_content where required_tier = 'free'$$, 1, 'T49 registered user reads free-tier exclusive content');
select test_h.expect_count($$select 1 from public.exclusive_content where required_tier = 'vip'$$, 0, 'T50 registered user cannot read VIP content');
select test_h.expect_count($$select 1 from public.releases where visibility = 'vip'$$, 0, 'T51 registered user cannot read VIP release');
select test_h.expect_true(not public.has_permission('dashboard.view'), 'T52 customer has no staff permission');
select test_h.expect_count($$select * from public.my_permissions()$$, 0, 'T53 my_permissions() empty for customer');
select test_h.expect_count($$select 1 from public.downloads$$, 0, 'T54 customer downloads view empty before payment');
reset role;
select test_h.expect_count($$select 1 from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002' and display_name = 'Cust B'$$, 1, 'T39b B profile untouched by A');

-- Customer B sees its own sent quotation
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.quotations$$, 1, 'T55 B reads own sent quotation');
select test_h.expect_count($$select 1 from public.orders where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 0, 'T56 B cannot read A orders');
select test_h.expect_count($$select 1 from public.user_addresses$$, 1, 'T57 B reads only own address');
reset role;

-- ---------------------------------------------------------------------------
-- VIP member
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.exclusive_content$$, 2, 'T60 VIP reads free + VIP exclusive content');
select test_h.expect_count($$select 1 from public.releases where visibility = 'vip'$$, 1, 'T61 VIP reads VIP release');
select test_h.expect_true(public.has_tier('vip') and not public.has_tier('all_access'), 'T62 has_tier respects plan rank');
select test_h.expect_count($$select 1 from public.orders$$, 0, 'T63 VIP reads no other users orders');
select test_h.expect_true(not public.is_staff(), 'T64 VIP is not staff');
do $$ begin update public.subscriptions set cancel_at_period_end = true; end $$;
select test_h.expect_error($$update public.subscriptions set status = 'active', current_period_end = now() + interval '10 years'$$, '42501', 'T65 VIP cannot extend own subscription');
reset role;
select test_h.expect_count($$select 1 from public.subscriptions where cancel_at_period_end and user_id = 'cccccccc-0000-4000-8000-000000000003'$$, 1, 'T66 VIP can set cancel_at_period_end');

-- ---------------------------------------------------------------------------
-- Staff: MFA (aal2) is required
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal1"}';
select test_h.expect_true(not public.has_permission('content.manage'), 'T70 content_manager without aal2 has no permission');
select test_h.expect_count($$select 1 from public.releases where published = false$$, 0, 'T71 content_manager at aal1 cannot read drafts');

-- content_manager at aal2
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.releases where published = false$$, 1, 'T72 content_manager (aal2) reads drafts');
select test_h.expect_count($$select 1 from public.orders$$, 0, 'T73 content_manager cannot read orders');
select test_h.expect_count($$select 1 from public.order_items$$, 0, 'T74 content_manager cannot read order_items');
select test_h.expect_count($$select 1 from public.bookings$$, 0, 'T75 content_manager cannot read bookings');
select test_h.expect_count($$select 1 from public.payments$$, 0, 'T76 content_manager cannot read payments');
select test_h.expect_count($$select 1 from public.audit_logs$$, 0, 'T77 content_manager cannot read audit_logs');
do $$ begin
  insert into public.releases (slug, title, type, artist, release_date, visibility) values ('cm-test', 'CM test', 'single', 'Test', current_date, 'public');
end $$;
select test_h.expect_count($$select 1 from public.releases where slug = 'cm-test'$$, 1, 'T78 content_manager creates a release');
select test_h.expect_error($$update public.releases set is_placeholder = true, published = true where slug = 'cm-test'$$, 'placeholder_not_publishable', 'T79 placeholder rows cannot be published outside dev seed');
do $$ declare n int; begin
  update public.products set price_usd_cents = 1 where slug = 'placeholder-tee';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: T80 content_manager edited a product'; end if;
  raise notice 'PASS: T80 content_manager cannot edit products';
end $$;
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'content_manager')$$, 'forbidden', 'T81 content_manager cannot assign roles');
select test_h.expect_true((public.admin_dashboard_stats() ->> 'merch_revenue_usd_cents') is null and (public.admin_dashboard_stats() ->> 'page_views_30d') is not null, 'T82 content_manager gets analytics but no revenue figures');
reset role;

-- finance_manager
set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-4000-8000-000000000015","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.orders$$, 2, 'T90 finance_manager reads orders (orders.view)');
do $$ declare n int; begin
  update public.products set price_usd_cents = 1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: T91 finance_manager edited products (% rows)', n; end if;
  raise notice 'PASS: T91 finance_manager cannot edit products';
end $$;
select test_h.expect_error($$insert into public.products (slug, name, category, price_usd_cents) values ('fm-x', 'FM X', 'cap', 100)$$, '42501', 'T92 finance_manager cannot create products');
select test_h.expect_error($$select public.staff_set_order_status('FX-2612-AAAAAAAA', 'processing', null)$$, 'forbidden', 'T93 finance_manager cannot change fulfilment (orders.manage)');
select test_h.expect_count($$select 1 from public.bookings$$, 0, 'T94 finance_manager cannot read bookings');
select test_h.expect_true((public.admin_dashboard_stats() ->> 'merch_revenue_usd_cents') is not null, 'T95 finance_manager sees revenue figures');
reset role;

-- booking_manager
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000013","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.bookings$$, 2, 'T100 booking_manager reads all bookings');
select test_h.expect_count($$select 1 from public.orders$$, 0, 'T101 booking_manager cannot read orders');
select test_h.expect_error($$update public.bookings set status = 'confirmed' where id = '0b000000-0000-4000-8000-0000000000a1'$$, 'booking_invalid_transition', 'T102 booking new -> confirmed rejected');
do $$ begin
  update public.bookings set status = 'under_review' where id = '0b000000-0000-4000-8000-0000000000a1';
  update public.bookings set status = 'quotation_sent' where id = '0b000000-0000-4000-8000-0000000000a1';
  update public.bookings set status = 'awaiting_deposit' where id = '0b000000-0000-4000-8000-0000000000a1';
  update public.bookings set status = 'confirmed' where id = '0b000000-0000-4000-8000-0000000000a1';
  update public.bookings set status = 'completed' where id = '0b000000-0000-4000-8000-0000000000a1';
  insert into public.booking_notes (booking_id, author_id, note) values ('0b000000-0000-4000-8000-0000000000a1', 'b0000000-0000-4000-8000-000000000013', 'Test note');
end $$;
select test_h.expect_count($$select 1 from public.booking_status_history where booking_id = '0b000000-0000-4000-8000-0000000000a1'$$, 6, 'T103 full booking chain recorded in booking_status_history (insert + 5 changes)');
select test_h.expect_error($$update public.bookings set status = 'cancelled' where id = '0b000000-0000-4000-8000-0000000000a1'$$, 'booking_invalid_transition', 'T104 terminal status cannot change');
do $$ begin update public.bookings set status = 'rejected' where id = '0b000000-0000-4000-8000-0000000000b1'; end $$;
select test_h.expect_count($$select 1 from public.bookings where id = '0b000000-0000-4000-8000-0000000000b1' and status = 'rejected'$$, 1, 'T105 rejected allowed from non-terminal');
select test_h.expect_error($$insert into public.booking_notes (booking_id, author_id, note) values ('0b000000-0000-4000-8000-0000000000a1', 'ad000000-0000-4000-8000-000000000011', 'spoof')$$, '42501', 'T106 booking note author must be the caller');
reset role;
-- customer A can see its booking history but not internal notes
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.booking_status_history$$, 6, 'T107 customer reads own booking status history');
select test_h.expect_count($$select 1 from public.booking_notes$$, 0, 'T108 customer cannot read internal booking notes');
reset role;

-- store_manager
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
do $$ begin update public.products set description = 'Edited by store manager' where slug = 'placeholder-tee'; end $$;
select test_h.expect_count($$select 1 from public.products where description = 'Edited by store manager'$$, 1, 'T110 store_manager edits products');
select test_h.expect_count($$select 1 from public.payments$$, 0, 'T111 store_manager cannot read payments (finance.view)');
select test_h.expect_error($$select public.staff_set_order_status('FX-2612-BBBBBBBB', 'refunded', null)$$, 'finance.refund', 'T112 store_manager cannot refund');
select test_h.expect_count($$select 1 from public.bookings$$, 0, 'T113 store_manager cannot read bookings');
reset role;

-- ---------------------------------------------------------------------------
-- Role management, audit, last super_admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'content_manager');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'role.assigned' and entity_id = 'bbbbbbbb-0000-4000-8000-000000000002' and actor_id = 'ad000000-0000-4000-8000-000000000011'$$, 1, 'T120 admin grants content_manager; audit row written');
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'finance_manager')$$, 'may not grant', 'T121 admin cannot grant finance_manager');
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'admin')$$, 'may not grant', 'T122 admin cannot grant admin');
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'super_admin')$$, 'may not grant', 'T123 admin cannot grant super_admin');
select test_h.expect_error($$select public.assign_role('bbbbbbbb-0000-4000-8000-000000000002', 'vip_member')$$, 'may not grant', 'T124 vip_member cannot be granted');
select test_h.expect_error($$select public.assign_role('ad000000-0000-4000-8000-000000000011', 'content_manager')$$, 'own roles', 'T125 admin cannot change own roles');
select test_h.expect_error($$select public.revoke_role('5a000000-0000-4000-8000-000000000010', 'super_admin')$$, 'may not revoke', 'T126 admin cannot revoke super_admin');
select test_h.expect_error($$select public.set_account_status('5a000000-0000-4000-8000-000000000010', 'suspended', 'test')$$, 'cannot manage', 'T127 admin cannot suspend a super_admin');
select test_h.expect_true((select count(*) from public.audit_logs) > 0, 'T128 admin reads audit_logs (security.view)');
select test_h.expect_error($$update public.audit_logs set action = 'tampered'$$, '42501', 'T129 audit_logs not updatable via API');
select test_h.expect_error($$delete from public.audit_logs$$, '42501', 'T130 audit_logs not deletable via API');
select public.revoke_role('bbbbbbbb-0000-4000-8000-000000000002', 'content_manager');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'role.revoked' and entity_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, 1, 'T131 revoke_role audited');
-- account suspension by admin -> history + immediate loss of own-row access
select public.set_account_status('dddddddd-0000-4000-8000-000000000004', 'suspended', 'test suspension');
select test_h.expect_count($$select 1 from public.account_status_history where user_id = 'dddddddd-0000-4000-8000-000000000004' and to_status = 'suspended'$$, 1, 'T132 set_account_status writes account_status_history');
reset role;
insert into public.orders (number, user_id, email, customer_name, fulfillment, currency, subtotal_usd_cents, total_usd_cents, total_cents)
values ('FX-2612-DDDDDDDD', 'dddddddd-0000-4000-8000-000000000004', 'x@example.test', 'Cust X', 'pickup', 'USD', 100, 100, 100);
set local role authenticated;
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.orders$$, 0, 'T133 suspended user loses access to own orders');
select test_h.expect_count($$select 1 from public.profiles$$, 0, 'T134 suspended user loses access to own profile');
reset role;
-- a suspended staff member loses permissions immediately
update public.profiles set status = 'suspended', status_reason = 'test' where id = 'c0000000-0000-4000-8000-000000000012';
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_true(not public.has_permission('content.manage'), 'T135 suspended content_manager has no permissions');
reset role;

-- Last super_admin
select test_h.expect_error($$delete from public.user_roles where user_id = '5a000000-0000-4000-8000-000000000010' and role_key = 'super_admin'$$, 'last_super_admin', 'T140 last super_admin role cannot be removed');
select test_h.expect_error($$update public.profiles set status = 'suspended' where id = '5a000000-0000-4000-8000-000000000010'$$, 'last_super_admin', 'T141 last super_admin cannot be suspended');
select test_h.expect_error($$delete from auth.users where id = '5a000000-0000-4000-8000-000000000010'$$, 'last_super_admin', 'T142 last super_admin cannot be deleted');
select test_h.expect_error($$select public.anonymise_user('5a000000-0000-4000-8000-000000000010')$$, 'last_super_admin', 'T143 last super_admin cannot be anonymised');
set local role authenticated;
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.revoke_role('5a000000-0000-4000-8000-000000000010', 'super_admin')$$, 'own roles', 'T144 super_admin cannot change own roles');
select public.assign_role('5a000000-0000-4000-8000-000000000017', 'super_admin');
select test_h.expect_count($$select 1 from public.user_roles where role_key = 'super_admin'$$, 2, 'T145 super_admin grants super_admin');
select public.revoke_role('5a000000-0000-4000-8000-000000000017', 'super_admin');
select test_h.expect_count($$select 1 from public.user_roles where role_key = 'super_admin'$$, 1, 'T146 non-last super_admin can be revoked');
reset role;

-- Provisioning (service role only)
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_error($$select public.provision_super_admin('s2@example.test')$$, 'super_admin_exists', 'T150 provisioning refuses when a super_admin exists');
select test_h.expect_error($$select public.provision_super_admin('nobody@example.test', true)$$, 'user_not_found', 'T151 provisioning requires an existing verified user');
select test_h.expect_true(public.provision_super_admin('s2@example.test', true) = '5a000000-0000-4000-8000-000000000017', 'T152 forced provisioning works');
reset role;

-- Staff invitations
set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.create_staff_invitation('nw@example.test', 'finance_manager', repeat('a', 64), now() + interval '7 days')$$, 'may not invite', 'T160 admin cannot invite finance_manager');
select public.create_staff_invitation('NW@example.test', 'store_manager', encode(sha256('test-token'::bytea), 'hex'), now() + interval '7 days');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.accept_staff_invitation(encode(sha256('test-token'::bytea), 'hex'))$$, 'invitation_invalid', 'T161 invitation cannot be accepted by another email');
set local request.jwt.claims = '{"sub":"e0000000-0000-4000-8000-000000000016","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.accept_staff_invitation(encode(sha256('test-token'::bytea), 'hex'))$$, 'mfa_required', 'T162 invitation acceptance requires aal2');
set local request.jwt.claims = '{"sub":"e0000000-0000-4000-8000-000000000016","role":"authenticated","aal":"aal2"}';
select test_h.expect_true(public.accept_staff_invitation(encode(sha256('test-token'::bytea), 'hex')) = 'store_manager', 'T163 invitee accepts and receives store_manager');
select test_h.expect_error($$select public.accept_staff_invitation(encode(sha256('test-token'::bytea), 'hex'))$$, 'invitation_invalid', 'T164 invitation is single-use');
reset role;

-- ---------------------------------------------------------------------------
-- create_order (service role), stock, exclusivity, discounts
-- ---------------------------------------------------------------------------
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
-- valid order: 2 x tee M (stock 10)
select test_h.expect_true((public.create_order($j${
  "number":"FX-2612-00000001","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","exchange_rate":1,"subtotal_usd_cents":6000,"discount_usd_cents":0,"shipping_usd_cents":0,
  "total_usd_cents":6000,"total_cents":6000,"payment_provider":"manual",
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","name":"x","unit_usd_cents":3000,"quantity":2,"digital":false}]}$j$::jsonb)
  ->> 'status') = 'awaiting_payment', 'T170 valid order accepted');
select test_h.expect_true((select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000511') = 8, 'T171 stock decremented');
select test_h.expect_count($$select 1 from public.inventory_movements m join public.orders o on o.id = m.order_id where o.number = 'FX-2612-00000001' and m.reason = 'sale' and m.delta = -2$$, 1, 'T172 inventory_movements row written for sale');
-- tampered unit price
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000002","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":100,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":100,"total_cents":100,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":100,"quantity":1}]}$j$::jsonb)$q$,
  'price_mismatch', 'T173 tampered unit price rejected');
-- tampered total only
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000003","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":1,"total_cents":1,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)$q$,
  'price_mismatch', 'T174 tampered total rejected');
-- tampered XCG conversion
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000004","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"XCG","exchange_rate":1.0,
  "subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)$q$,
  'price_mismatch', 'T175 tampered XCG total rejected');
-- oversold: XXL stock 2, two lines of 2 (aggregated = 4)
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000005","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":14000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":14000,"total_cents":14000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000513","unit_usd_cents":3500,"quantity":2},
           {"kind":"product","ref_id":"00000000-0000-4000-a000-000000000513","unit_usd_cents":3500,"quantity":2}]}$j$::jsonb)$q$,
  'out_of_stock', 'T176 oversold variant rejected (quantities aggregated per variant)');
-- partial failure leaves no trace: in-stock line + oversold line
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000006","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":13500,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":13500,"total_cents":13500,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1},
           {"kind":"product","ref_id":"00000000-0000-4000-a000-000000000513","unit_usd_cents":3500,"quantity":3}]}$j$::jsonb)$q$,
  'out_of_stock', 'T177 mixed order with one oversold line rejected');
select test_h.expect_true((select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000511') = 8
  and not exists (select 1 from public.orders where number in ('FX-2612-00000005', 'FX-2612-00000006')), 'T178 failed order rolled back entirely (stock unchanged, no order row)');
-- exclusive beat: first buyer reserves it
select test_h.expect_true((public.create_order($j${
  "number":"FX-2612-0000000A","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":49999,"discount_usd_cents":0,"shipping_usd_cents":0,
  "total_usd_cents":49999,"total_cents":49999,
  "items":[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000401","license_id":"00000000-0000-4000-a000-000000000305","unit_usd_cents":49999,"quantity":1}]}$j$::jsonb)
  ->> 'status') = 'awaiting_payment', 'T180 exclusive beat licence ordered (reserved)');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-0000000B","user_id":"bbbbbbbb-0000-4000-8000-000000000002","email":"b@example.test","customer_name":"Cust B",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":49999,"discount_usd_cents":0,"shipping_usd_cents":0,
  "total_usd_cents":49999,"total_cents":49999,
  "items":[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000401","license_id":"00000000-0000-4000-a000-000000000305","unit_usd_cents":49999,"quantity":1}]}$j$::jsonb)$q$,
  'beat_unavailable', 'T181 exclusive beat cannot be sold twice');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-0000000C","user_id":"bbbbbbbb-0000-4000-8000-000000000002","email":"b@example.test","customer_name":"Cust B",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":2999,"discount_usd_cents":0,"shipping_usd_cents":0,
  "total_usd_cents":2999,"total_cents":2999,
  "items":[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000401","license_id":"00000000-0000-4000-a000-000000000301","unit_usd_cents":2999,"quantity":1}]}$j$::jsonb)$q$,
  'beat_unavailable', 'T182 no other licence of an exclusively reserved beat can be sold');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-0000000D","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":2999,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":2999,"total_cents":2999,
  "items":[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000402","license_id":"00000000-0000-4000-a000-000000000301","unit_usd_cents":2999,"quantity":1}]}$j$::jsonb)$q$,
  'digital items require an account', 'T183 digital purchase requires an account');
-- discount usage limit (max 1)
reset role;
insert into public.discount_codes (code, type, value, active, max_redemptions) values ('ONCEONLY', 'fixed', 500, true, 1);
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_true((public.create_order($j${
  "number":"FX-2612-0000000E","email":"b@example.test","customer_name":"Cust B","fulfillment":"pickup","currency":"USD",
  "discount_code":"ONCEONLY","subtotal_usd_cents":3000,"discount_usd_cents":500,"shipping_usd_cents":0,"total_usd_cents":2500,"total_cents":2500,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000512","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)
  ->> 'total_usd_cents')::int = 2500, 'T184 discount code applied and repriced');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-0000000F","email":"a@example.test","customer_name":"Cust A","fulfillment":"pickup","currency":"USD",
  "discount_code":"ONCEONLY","subtotal_usd_cents":3000,"discount_usd_cents":500,"shipping_usd_cents":0,"total_usd_cents":2500,"total_cents":2500,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000512","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)$q$,
  'discount_exhausted', 'T185 discount usage limit enforced');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-00000010","email":"a@example.test","customer_name":"Cust A","fulfillment":"pickup","currency":"USD",
  "discount_code":"PLACEHOLDER10","subtotal_usd_cents":3000,"discount_usd_cents":3000,"shipping_usd_cents":0,"total_usd_cents":0,"total_cents":0,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000512","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)$q$,
  'price_mismatch', 'T186 inflated client discount rejected');

-- ---------------------------------------------------------------------------
-- Payments: idempotency, transitions, amount validation (service role)
-- ---------------------------------------------------------------------------
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'paid', 'testpay', 'evt_000001', 50000, 'USD', '{}') ->> 'reason') = 'ignored:amount_mismatch', 'T190 wrong amount does not mark order paid');
select test_h.expect_true((select status from public.orders where number = 'FX-2612-0000000A') = 'awaiting_payment', 'T191 order still awaiting payment after mismatch');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'paid', 'testpay', 'evt_000002', 49999, 'USD', '{}') ->> 'status') = 'processed', 'T192 correct payment event processed');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'paid', 'testpay', 'evt_000002', 49999, 'USD', '{}') ->> 'status') = 'duplicate', 'T193 duplicate payment event ignored');
select test_h.expect_count($$select 1 from public.payments where provider_event_id = 'evt_000002'$$, 1, 'T194 duplicate event stored once');
select test_h.expect_count($$select 1 from public.digital_downloads d join public.order_items oi on oi.id = d.order_item_id join public.orders o on o.id = oi.order_id where o.number = 'FX-2612-0000000A'$$, 1, 'T195 download entitlement created exactly once');
select test_h.expect_true((select status from public.beats where id = '00000000-0000-4000-a000-000000000401') = 'sold_exclusive', 'T196 paid exclusive marks beat sold_exclusive');
select test_h.expect_error($$update public.beats set status = 'available' where id = '00000000-0000-4000-a000-000000000401'$$, 'beat_unavailable', 'T197 sold exclusive beat cannot be put back on sale');
select test_h.expect_error($$insert into public.payments (provider, provider_event_id, type, amount_cents, currency) values ('x', 'evt_direct', 'payment.succeeded', 1, 'USD')$$, '42501', 'T198 service role cannot write payments outside the function');
-- cancel then attempt to pay
select public.set_order_payment_status('FX-2612-0000000E', 'cancelled', 'testpay', 'evt_000003', 0, 'USD', '{}');
select test_h.expect_true((select redemptions from public.discount_codes where code = 'ONCEONLY') = 0 and (select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000512') = 5,
  'T199 cancellation restores stock and discount redemption');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000E', 'paid', 'testpay', 'evt_000004', 2500, 'USD', '{}') ->> 'reason') like 'ignored:transition_cancelled_to_paid', 'T200 cancelled -> paid is refused');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'refunded', 'testpay', 'evt_000005', 1, 'USD', '{}') ->> 'reason') = 'ignored:amount_mismatch', 'T201 refund amount validated');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'refunded', 'testpay', 'evt_000006', 49999, 'USD', '{}') ->> 'status') = 'processed', 'T202 full refund processed');
select test_h.expect_true((public.set_order_payment_status('FX-2612-0000000A', 'paid', 'testpay', 'evt_000007', 49999, 'USD', '{}') ->> 'reason') like 'ignored:transition_refunded_to_paid', 'T203 refunded -> paid is refused');
select test_h.expect_true((select revoked_at is not null from public.digital_downloads d join public.order_items oi on oi.id = d.order_item_id join public.orders o on o.id = oi.order_id where o.number = 'FX-2612-0000000A'), 'T204 refund revokes downloads');
select test_h.expect_true((public.set_order_payment_status('FX-2612-00000001', 'payment_failed', 'testpay', 'evt_000008', 1, 'USD', '{}') ->> 'reason') = 'ignored:amount_mismatch', 'T205 failed-event amount validated');
select test_h.expect_true(public.rate_limit_hit('t:k', 2, 60) and public.rate_limit_hit('t:k', 2, 60) and not public.rate_limit_hit('t:k', 2, 60), 'T206 rate_limit_hit enforces the limit');
reset role;

-- staff manual payment + customer visibility
set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
select test_h.expect_true((public.staff_set_order_status('FX-2612-00000001', 'paid', null) ->> 'order_status') = 'paid', 'T210 store_manager confirms manual payment');
select test_h.expect_error($$select public.staff_set_order_status('FX-2612-00000001', 'awaiting_payment', null)$$, 'order_invalid_transition', 'T211 staff cannot move paid back to awaiting_payment');
select test_h.expect_true((public.staff_set_order_status('FX-2612-00000001', 'completed', null) ->> 'order_status') = 'completed', 'T212 staff completes order');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.payments$$, 7, 'T213 customer reads payments of own orders only');
select test_h.expect_count($$select 1 from public.downloads$$, 1, 'T214 customer sees own download entitlement via downloads view');
reset role;

-- Account deletion workflow
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select public.anonymise_user('bbbbbbbb-0000-4000-8000-000000000002', 'test');
reset role;
select test_h.expect_count($$select 1 from public.orders where email = 'b@example.test' or customer_name = 'Cust B'$$, 0, 'T220 anonymise_user scrubs PII from orders');
select test_h.expect_true(exists (select 1 from public.orders where number = 'FX-2612-BBBBBBBB' and total_cents = 3000 and anonymised_at is not null), 'T221 financial record retained after anonymisation');
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select test_h.expect_count($$select 1 from public.user_addresses where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, 0, 'T222 deleting the auth user cascades personal rows');
select test_h.expect_error($$update public.audit_logs set action = 'x'$$, 'append-only', 'T223 audit_logs immutable even for the table owner');

rollback;
\o
\echo 'ALL RLS TESTS PASSED'
