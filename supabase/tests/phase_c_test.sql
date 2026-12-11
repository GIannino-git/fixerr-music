-- =============================================================================
-- FIXERR MUSIC: Phase C (WP1) database tests (LOCAL STACK ONLY)
-- Run:  psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/phase_c_test.sql
-- Same style as rls_test.sql: ONE transaction, rolled back at the end; each assertion
-- raises 'FAIL: ...' (non-zero exit) or emits NOTICE 'PASS: ...'.
-- Test identities (fake, *.example.test):
--   A  aaaaaaaa-...-0001 customer        B  bbbbbbbb-...-0002 customer
--   SA 5a000000-...-0010 super_admin     AD ad000000-...-0011 admin
--   CM c0000000-...-0012 content_manager BM b0000000-...-0013 booking_manager
--   SM 50000000-...-0014 store_manager   FM f0000000-...-0015 finance_manager
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null
set client_min_messages = notice;
begin;

create schema test_h;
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
-- scratch values shared between role switches
create table test_h.kv (k text primary key, v text);
grant usage on schema test_h to anon, authenticated, service_role;
grant execute on all functions in schema test_h to anon, authenticated, service_role;
grant all on test_h.kv to anon, authenticated, service_role;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@example.test',  now(), '{"display_name":"Cust A"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@example.test',  now(), '{"display_name":"Cust B"}', 'authenticated', 'authenticated'),
  ('5a000000-0000-4000-8000-000000000010', 'sa@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('ad000000-0000-4000-8000-000000000011', 'ad@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-000000000012', 'cm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-000000000013', 'bm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('50000000-0000-4000-8000-000000000014', 'sm@example.test', now(), '{}', 'authenticated', 'authenticated'),
  ('f0000000-0000-4000-8000-000000000015', 'fm@example.test', now(), '{}', 'authenticated', 'authenticated');
insert into public.user_roles (user_id, role_key) values
  ('5a000000-0000-4000-8000-000000000010', 'super_admin'),
  ('ad000000-0000-4000-8000-000000000011', 'admin'),
  ('c0000000-0000-4000-8000-000000000012', 'content_manager'),
  ('b0000000-0000-4000-8000-000000000013', 'booking_manager'),
  ('50000000-0000-4000-8000-000000000014', 'store_manager'),
  ('f0000000-0000-4000-8000-000000000015', 'finance_manager');

-- auth sessions / factors (fixtures only; no real tokens)
insert into auth.sessions (id, user_id, created_at, updated_at, aal, user_agent, ip) values
  ('5e550000-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '2 days', now(), 'aal1', 'TestAgent/1', '192.0.2.10'),
  ('5e550000-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '1 day', now(), 'aal1', 'TestAgent/2', '192.0.2.11'),
  ('5e550000-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', now(), now(), 'aal1', 'TestAgent/3', '192.0.2.12'),
  ('5e550000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-000000000012', now(), now(), 'aal2', 'TestAgent/4', '192.0.2.13');
insert into auth.refresh_tokens (token, user_id, revoked, created_at, updated_at, session_id) values
  ('test-refresh-a2', 'aaaaaaaa-0000-4000-8000-000000000001', false, now(), now(), '5e550000-0000-4000-8000-0000000000a2');
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at) values
  ('fac70000-0000-4000-8000-0000000000c1', 'c0000000-0000-4000-8000-000000000012', 'test', 'totp', 'verified', now(), now());

-- ===========================================================================
-- 1. email_deliveries
-- ===========================================================================
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
insert into public.email_deliveries (template, to_hash, to_masked, subject, status, next_attempt_at, idempotency_key)
values ('order.paid', encode(sha256('a@example.test'::bytea), 'hex'), 'a***@e***.test', 'Test subject', 'queued', now(), 'order.paid:FX-TEST-0001');
update public.email_deliveries set attempts = 1, status = 'failed', last_error_code = 'provider_timeout' where idempotency_key = 'order.paid:FX-TEST-0001';
select test_h.expect_count($$select 1 from public.email_deliveries where status = 'failed' and attempts = 1$$, 1, 'P001 service_role inserts and updates email_deliveries');
select test_h.expect_error($$insert into public.email_deliveries (template, to_hash, to_masked, subject, idempotency_key) values ('order.paid', repeat('a', 64), 'x***', 's', 'order.paid:FX-TEST-0001')$$, '23505', 'P002 idempotency_key is unique');
select test_h.expect_error($$delete from public.email_deliveries$$, '42501', 'P003 service_role cannot delete email_deliveries directly');
select test_h.expect_error($$insert into public.email_deliveries (template, to_hash, to_masked, subject) values ('x', 'not-a-hash', 'x***', 's')$$, '23514', 'P004 to_hash must be sha256 hex');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select 1 from public.email_deliveries$$, '42501', 'P005 anon has no access to email_deliveries');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.email_deliveries$$, 0, 'P006 customer reads no email_deliveries');
select test_h.expect_error($$insert into public.email_deliveries (template, to_hash, to_masked, subject) values ('x', repeat('a', 64), 'x***', 's')$$, '42501', 'P007 customer cannot insert email_deliveries');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.email_deliveries$$, 0, 'P008 content_manager (no security.view) reads no email_deliveries');
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.email_deliveries$$, 1, 'P009 admin (security.view) reads email_deliveries');
select test_h.expect_error($$update public.email_deliveries set status = 'sent'$$, '42501', 'P010 admin cannot update email_deliveries');
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.email_deliveries$$, 0, 'P011 admin without aal2 reads no email_deliveries');
reset role;
select test_h.expect_true(exists (select 1 from pg_indexes where tablename = 'email_deliveries' and indexdef like '%(status, next_attempt_at)%'), 'P012 index on email_deliveries (status, next_attempt_at)');

-- ===========================================================================
-- 2. app_errors
-- ===========================================================================
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
insert into public.app_errors (level, scope, code, message, request_id, path) values ('error', 'checkout', 'db_error', 'redacted message', 'req-1', '/checkout');
select test_h.expect_error($$update public.app_errors set message = 'x'$$, '42501', 'P020 service_role cannot update app_errors');
select test_h.expect_error($$delete from public.app_errors$$, '42501', 'P021 service_role cannot delete app_errors directly');
reset role;
select test_h.expect_error($$update public.app_errors set message = 'x'$$, 'append-only', 'P022 app_errors append-only even for the table owner');
insert into public.app_errors (created_at, level, scope, message) values (now() - interval '120 days', 'warn', 'old', 'old entry');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select 1 from public.app_errors$$, '42501', 'P023 anon has no access to app_errors');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.app_errors$$, 0, 'P024 customer reads no app_errors');
select test_h.expect_error($$insert into public.app_errors (scope, message) values ('x', 'y')$$, '42501', 'P025 customer cannot insert app_errors');
select test_h.expect_error($$select public.purge_expired_logs()$$, '42501', 'P026 customer cannot call purge_expired_logs');
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.app_errors$$, 0, 'P027 store_manager reads no app_errors');
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.app_errors$$, 2, 'P028 super_admin (security.view) reads app_errors');
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_true((public.purge_expired_logs() ->> 'app_errors')::int = 1, 'P029 purge_expired_logs removes app_errors older than 90 days');
select test_h.expect_count($$select 1 from public.app_errors$$, 1, 'P030 recent app_errors kept by purge');
reset role;

-- ===========================================================================
-- 3. website_settings: new keys, public allow-list, permissions, secret guard
-- ===========================================================================
insert into public.website_settings (key, value) values
  ('maintenance', '{"enabled": false}'), ('announcements', '{"items": []}'), ('footer', '{"text": "[Placeholder]"}'),
  ('branding', '{"accent": "#ff0000"}'), ('locale', '{"default": "en"}'), ('privacy', '{"cookieBanner": true}'),
  ('general', '{"timezone": "America/Curacao"}'), ('media', '{"hero": null}');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_count($$select 1 from public.website_settings where key in ('maintenance', 'announcements', 'footer', 'branding', 'locale', 'privacy', 'media')$$, 7, 'P040 anon reads the new public keys');
select test_h.expect_count($$select 1 from public.website_settings where key = 'general'$$, 0, 'P041 anon cannot read general (staff-only)');
reset role;
select test_h.expect_true(public.website_setting_permission('media') = 'branding.manage' and public.website_setting_permission('general') = 'settings.manage'
  and public.website_setting_permission('branding') = 'branding.manage' and public.website_setting_permission('locale') = 'settings.manage'
  and public.website_setting_permission('maintenance') = 'settings.manage' and public.website_setting_permission('privacy') = 'settings.manage'
  and public.website_setting_permission('announcements') = 'content.manage' and public.website_setting_permission('footer') = 'content.manage',
  'P042 website_setting_permission maps the new keys as specified');
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
do $$ begin update public.website_settings set value = '{"items": [{"text": "Test announcement"}]}' where key = 'announcements'; end $$;
select test_h.expect_count($$select 1 from public.website_settings where key = 'announcements' and value -> 'items' -> 0 ->> 'text' = 'Test announcement'$$, 1, 'P043 content_manager edits announcements');
do $$ declare n int; begin
  update public.website_settings set value = '{"enabled": true}' where key = 'maintenance';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: P044 content_manager changed maintenance'; end if;
  raise notice 'PASS: P044 content_manager cannot change maintenance (settings.manage)';
end $$;
select test_h.expect_error($$insert into public.website_settings (key, value) values ('branding', '{}') on conflict (key) do update set value = excluded.value$$, '42501', 'P045 content_manager cannot write branding');
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
do $$ begin update public.website_settings set value = '{"accent": "#00ff00"}' where key = 'branding'; end $$;
select test_h.expect_count($$select 1 from public.website_settings where key = 'branding' and value ->> 'accent' = '#00ff00'$$, 1, 'P046 admin (branding.manage) edits branding');
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
do $$ begin update public.website_settings set value = '{"enabled": true, "message": "Back soon"}' where key = 'maintenance'; end $$;
select test_h.expect_count($$select 1 from public.website_settings where key = 'maintenance' and (value ->> 'enabled')::boolean$$, 1, 'P047 super_admin toggles maintenance');
select test_h.expect_error($$update public.website_settings set value = '{"enabled": true, "bypassToken": "abc"}' where key = 'maintenance'$$, 'public_setting_secret', 'P048 public key refuses credential-like fields');
do $$ begin update public.website_settings set value = '{"timezone": "UTC", "apiKey": "x"}' where key = 'general'; end $$;
select test_h.expect_count($$select 1 from public.website_settings where key = 'general' and value ? 'apiKey'$$, 1, 'P049 staff-only key is not subject to the public secret guard');
reset role;

-- ===========================================================================
-- 4. pages: draft / publish / unpublish / embargo
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$insert into public.pages (slug, title, status) values ('bad-publish', 'X', 'published')$$, 'page_publish_protected', 'P060 new pages cannot be inserted as published');
do $$ begin
  insert into public.pages (id, slug, title) values ('9a9e0000-0000-4000-8000-000000000001', 'faq', 'FAQ v1');
  insert into public.page_sections (id, page_id, kind, content, sort_order) values
    ('5ec70000-0000-4000-8000-000000000001', '9a9e0000-0000-4000-8000-000000000001', 'faq', '{"q": "Question 1", "a": "Answer 1"}', 10);
end $$;
select test_h.expect_count($$select 1 from public.pages where slug = 'faq' and status = 'draft' and not published$$, 1, 'P061 new page starts as draft');
select test_h.expect_count($$select 1 from public.page_sections where kind = 'faq'$$, 1, 'P062 page_sections accepts kind faq');
select test_h.expect_error($$update public.pages set status = 'published' where slug = 'faq'$$, 'page_publish_protected', 'P063 status cannot be set directly');
select test_h.expect_error($$update public.pages set published = true where slug = 'faq'$$, 'page_publish_protected', 'P064 legacy published flag cannot be set directly');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true(public.published_page('faq') is null, 'P065 anon cannot see a draft page');
select test_h.expect_error($$select 1 from public.pages$$, '42501', 'P066 anon has no direct access to pages');
select test_h.expect_error($$select 1 from public.page_sections$$, '42501', 'P067 anon has no direct access to page_sections');
select test_h.expect_true((public.published_page('about') ->> 'slug') = 'about', 'P068 anon reads seeded published page via published_page()');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.pages$$, 0, 'P069 customer reads no pages rows directly');
select test_h.expect_error($$select public.publish_page('9a9e0000-0000-4000-8000-000000000001')$$, 'forbidden', 'P070 customer cannot publish');
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.publish_page('9a9e0000-0000-4000-8000-000000000001')$$, 'forbidden', 'P071 store_manager cannot publish');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_true((public.publish_page('9a9e0000-0000-4000-8000-000000000001') ->> 'status') = 'published', 'P072 content_manager publishes');
do $$ begin
  update public.pages set title = 'FAQ v2 draft' where slug = 'faq';
  update public.page_sections set content = '{"q": "Draft question", "a": "Draft"}' where id = '5ec70000-0000-4000-8000-000000000001';
end $$;
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true((public.published_page('faq') ->> 'title') = 'FAQ v1'
  and (public.published_page('faq') -> 'sections' -> 0 -> 'content' ->> 'q') = 'Question 1', 'P073 anon sees the published snapshot, not later draft edits');
select test_h.expect_true(exists (select 1 from public.published_pages() where slug = 'faq'), 'P074 published_pages() lists the page');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select public.publish_page('9a9e0000-0000-4000-8000-000000000001', now() + interval '1 day');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true(public.published_page('faq') is null, 'P075 publish_at in the future hides the page');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select public.publish_page('9a9e0000-0000-4000-8000-000000000001');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true((public.published_page('faq') ->> 'title') = 'FAQ v2 draft', 'P076 republishing makes the draft live');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select public.unpublish_page('9a9e0000-0000-4000-8000-000000000001');
select test_h.expect_count($$select 1 from public.pages where slug = 'faq' and status = 'draft' and not published and published_snapshot is null$$, 1, 'P077 unpublish returns the page to draft');
do $$ begin insert into public.pages (id, slug, title, is_placeholder) values ('9a9e0000-0000-4000-8000-000000000002', 'ph-page', '[Placeholder] P', true); end $$;
select test_h.expect_error($$select public.publish_page('9a9e0000-0000-4000-8000-000000000002')$$, 'placeholder_not_publishable', 'P078 placeholder pages cannot be published');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true(public.published_page('faq') is null, 'P079 anon cannot see an unpublished page');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select public.publish_page('9a9e0000-0000-4000-8000-000000000001');
do $$ begin update public.pages set deleted_at = now() where slug = 'faq'; end $$;
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_true(public.published_page('faq') is null and not exists (select 1 from public.published_pages() where slug = 'faq'), 'P080 a soft-deleted page is invisible even when published');
reset role;
update public.pages set deleted_at = null where slug = 'faq';

-- ===========================================================================
-- 5. content_revisions + restore_revision
-- ===========================================================================
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'pages' and entity_id = '9a9e0000-0000-4000-8000-000000000001'$$, 2, 'P090 page revisions: insert + one content edit (publish/unpublish/delete add none)');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'page_sections' and entity_id = '5ec70000-0000-4000-8000-000000000001'$$, 2, 'P091 section revisions recorded');
select test_h.expect_true((select created_by from public.content_revisions where entity = 'pages' and entity_id = '9a9e0000-0000-4000-8000-000000000001' and version = 2) = 'c0000000-0000-4000-8000-000000000012', 'P092 revision records the editor');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'website_settings' and entity_id = 'announcements'$$, 2, 'P093 CMS setting revisions recorded (insert + edit)');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'website_settings' and entity_id in ('maintenance', 'general', 'currency')$$, 0, 'P094 non-CMS settings keys get no revisions');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'website_settings' and entity_id = 'page:about' and version = 1$$, 1, 'P095 seeded CMS rows have revision 1');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select 1 from public.content_revisions$$, '42501', 'P096 anon has no access to content_revisions');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.content_revisions$$, 0, 'P097 customer reads no revisions');
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.content_revisions$$, 0, 'P098 store_manager reads no revisions');
select test_h.expect_error($$select public.restore_revision('pages', '9a9e0000-0000-4000-8000-000000000001', 1)$$, 'forbidden', 'P099 store_manager cannot restore');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_true((select count(*) from public.content_revisions where entity = 'pages') > 0, 'P100 content_manager reads page revisions');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'website_settings' and entity_id = 'media'$$, 0, 'P101 content_manager cannot read media revisions (branding.manage)');
select test_h.expect_error($$insert into public.content_revisions (entity, entity_id, version, snapshot) values ('pages', 'x', 99, '{}')$$, '42501', 'P102 content_manager cannot insert revisions');
select test_h.expect_error($$delete from public.content_revisions$$, '42501', 'P103 content_manager cannot delete revisions');
select test_h.expect_true((public.restore_revision('pages', '9a9e0000-0000-4000-8000-000000000001', 1) ->> 'new_version')::int = 3, 'P104 restore_revision creates a new version');
select test_h.expect_count($$select 1 from public.pages where id = '9a9e0000-0000-4000-8000-000000000001' and title = 'FAQ v1'$$, 1, 'P105 restore puts the old title back');
select test_h.expect_count($$select 1 from public.content_revisions where entity = 'pages' and entity_id = '9a9e0000-0000-4000-8000-000000000001' and version = 3 and note = 'restore of v1'$$, 1, 'P106 restored version is labelled');
select public.restore_revision('page_sections', '5ec70000-0000-4000-8000-000000000001', 1);
select test_h.expect_count($$select 1 from public.page_sections where id = '5ec70000-0000-4000-8000-000000000001' and content ->> 'q' = 'Question 1'$$, 1, 'P107 section restore');
select test_h.expect_error($$select public.restore_revision('website_settings', 'currency', 1)$$, 'invalid_entity', 'P108 non-CMS key cannot be restored');
select test_h.expect_error($$select public.restore_revision('website_settings', 'media', 1)$$, 'forbidden', 'P109 content_manager cannot restore media (branding.manage)');
select public.restore_revision('website_settings', 'announcements', 1);
select test_h.expect_count($$select 1 from public.website_settings where key = 'announcements' and value = '{"items": []}'::jsonb$$, 1, 'P110 settings restore');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'content.revision_restored'$$, 0, 'P111 content_manager cannot read the audit log of restores (security.view)');
reset role;
select test_h.expect_count($$select 1 from public.audit_logs where action = 'content.revision_restored' and actor_id = 'c0000000-0000-4000-8000-000000000012'$$, 3, 'P112 restores are audited');
set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_true((public.restore_revision('website_settings', 'media', 1) ->> 'restored_version')::int = 1, 'P113 admin (branding.manage) restores media');
reset role;
-- pruning to 50
do $$ begin for i in 1..60 loop update public.navigation_items set label = 'Music ' || i where href = '/music'; end loop; end $$;
select test_h.expect_true((select count(*) = 50 and min(version) = 12 and max(version) = 61 from public.content_revisions r
  join public.navigation_items n on r.entity = 'navigation_items' and r.entity_id = n.id::text where n.href = '/music'), 'P114 only the last 50 revisions are kept');
select test_h.expect_error($$update public.content_revisions set note = 'x'$$, 'append-only', 'P115 revisions immutable even for the owner');
select test_h.expect_error($$delete from public.content_revisions$$, 'append-only', 'P116 revisions not deletable outside the pruning trigger');

-- ===========================================================================
-- 6. soft delete
-- ===========================================================================
insert into public.streaming_links (release_id, platform, url) values ('00000000-0000-4000-a000-000000000101', 'spotify', 'https://example.test/placeholder');
update public.releases set deleted_at = now() where slug = 'placeholder-single';
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_count($$select 1 from public.releases where slug = 'placeholder-single'$$, 0, 'P120 anon cannot see a soft-deleted release');
select test_h.expect_count($$select 1 from public.tracks where release_id = '00000000-0000-4000-a000-000000000101'$$, 0, 'P121 tracks of a soft-deleted release are hidden');
select test_h.expect_count($$select 1 from public.streaming_links sl where sl.release_id = '00000000-0000-4000-a000-000000000101'$$, 0, 'P122 children inherit soft delete');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.releases where slug = 'placeholder-single'$$, 1, 'P123 staff still see soft-deleted rows');
do $$ begin insert into public.releases (slug, title, type, artist, release_date) values ('placeholder-single', 'Reused slug', 'single', 'Test', current_date); end $$;
select test_h.expect_count($$select 1 from public.releases where slug = 'placeholder-single'$$, 2, 'P124 slug reusable after soft delete');
select test_h.expect_error($$insert into public.releases (slug, title, type, artist, release_date) values ('placeholder-single', 'Dup', 'single', 'Test', current_date)$$, '23505', 'P125 slug still unique among live rows');
reset role;
update public.tracks set deleted_at = now() where id = '00000000-0000-4000-a000-000000000203';
update public.videos set deleted_at = now() where slug = 'placeholder-video';
update public.events set deleted_at = now() where slug = 'placeholder-event';
update public.services set deleted_at = now() where slug = 'placeholder-mixing';
update public.beats set deleted_at = now() where slug = 'placeholder-beat-two';
update public.beat_prices set deleted_at = now() where beat_id = '00000000-0000-4000-a000-000000000401' and license_id = '00000000-0000-4000-a000-000000000302';
update public.product_variants set deleted_at = now() where sku = 'PH-TEE-L';
update public.membership_benefits set deleted_at = now() where label = '[Placeholder] Early previews';
update public.exclusive_content set deleted_at = now() where title = '[Placeholder] Members post';
insert into public.media_assets (id, bucket, path, mime_type, size_bytes, rights_status, title, alt_text, credit, tags, deleted_at) values
  ('3ed1a000-0000-4000-8000-000000000001', 'public-media', 'test/deleted.jpg', 'image/jpeg', 100, 'cleared', 'Deleted image', 'alt', null, '{}', now());
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_count($$select 1 from public.tracks where id = '00000000-0000-4000-a000-000000000203'$$, 0, 'P126 soft-deleted track hidden');
select test_h.expect_count($$select 1 from public.videos where slug = 'placeholder-video'$$, 0, 'P127 soft-deleted video hidden');
select test_h.expect_count($$select 1 from public.events where slug = 'placeholder-event'$$, 0, 'P128 soft-deleted event hidden');
select test_h.expect_count($$select 1 from public.services where slug = 'placeholder-mixing'$$, 0, 'P129 soft-deleted service hidden');
select test_h.expect_count($$select 1 from public.beats where slug = 'placeholder-beat-two'$$, 0, 'P130 soft-deleted beat hidden');
select test_h.expect_count($$select 1 from public.beat_prices where license_id = '00000000-0000-4000-a000-000000000302'$$, 0, 'P131 soft-deleted beat price hidden');
select test_h.expect_count($$select 1 from public.product_variants where sku = 'PH-TEE-L'$$, 0, 'P132 soft-deleted variant hidden');
select test_h.expect_true((select not (benefits @> array['[Placeholder] Early previews']::text[]) from public.memberships where id = 'vip'), 'P133 soft-deleted benefit hidden from memberships view');
select test_h.expect_true((select count(*) from public.exclusive_content_index) = 1, 'P134 soft-deleted exclusive content removed from teasers');
select test_h.expect_count($$select 1 from public.media_assets where id = '3ed1a000-0000-4000-8000-000000000001'$$, 0, 'P135 soft-deleted media asset hidden');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.exclusive_content where title = '[Placeholder] Members post'$$, 0, 'P136 member cannot read soft-deleted exclusive content');
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-5D000001","email":"a@example.test","customer_name":"Cust A","fulfillment":"pickup","currency":"USD",
  "subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000512","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)$q$,
  'out_of_stock', 'P137 soft-deleted variant cannot be ordered');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-5D000002","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":2999,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":2999,"total_cents":2999,
  "items":[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000402","license_id":"00000000-0000-4000-a000-000000000301","unit_usd_cents":2999,"quantity":1}]}$j$::jsonb)$q$,
  'beat_unavailable', 'P138 soft-deleted beat cannot be ordered');
reset role;
-- purge
update public.releases set deleted_at = now() - interval '100 days' where slug = 'placeholder-single' and deleted_at is not null;
update public.media_assets set deleted_at = now() - interval '100 days' where id = '3ed1a000-0000-4000-8000-000000000001';
update public.videos set deleted_at = now() - interval '100 days' where slug = 'placeholder-video';
set local role authenticated;
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.purge_soft_deleted()$$, '42501', 'P139 staff cannot call purge_soft_deleted');
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
insert into test_h.kv values ('purge', public.purge_soft_deleted()::text);
reset role;
select test_h.expect_true(((select v from test_h.kv where k = 'purge')::jsonb -> 'deleted' ->> 'releases')::int = 1
  and ((select v from test_h.kv where k = 'purge')::jsonb -> 'deleted' ->> 'videos')::int = 1, 'P140 purge removes rows soft-deleted > 90 days');
select test_h.expect_true(exists (select 1 from public.tracks where id = '00000000-0000-4000-a000-000000000203')
  and exists (select 1 from public.events where slug = 'placeholder-event'), 'P141 purge keeps recently soft-deleted rows');
select test_h.expect_true(((select v from test_h.kv where k = 'purge')::jsonb -> 'storage_objects') @> '[{"bucket":"public-media","path":"test/deleted.jpg"}]', 'P142 purge returns storage objects to delete');
select test_h.expect_true(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname = 'purge_soft_deleted' and has_function_privilege('service_role', p.oid, 'execute')), 'P143 private.purge_soft_deleted not directly executable (public wrapper only)');

-- ===========================================================================
-- 7. media_assets metadata + search
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
do $$ begin
  insert into public.media_assets (bucket, path, mime_type, size_bytes, title, alt_text, credit, tags, width, height, thumbnail_path, checksum_sha256)
  values ('public-media', 'test/stage.jpg', 'image/jpeg', 2048, 'Stage lights', 'Stage at night', 'Placeholder credit', '{concert,curacao}', 1200, 800,
          'test/stage-thumb.jpg', encode(sha256('x'::bytea), 'hex'));
end $$;
select test_h.expect_count($$select 1 from public.media_assets where search @@ to_tsquery('simple', 'stage & lights')$$, 1, 'P150 media search matches title');
select test_h.expect_count($$select 1 from public.media_assets where search @@ to_tsquery('simple', 'curacao')$$, 1, 'P151 media search matches tags');
select test_h.expect_count($$select 1 from public.media_assets where tags @> '{concert}'$$, 1, 'P152 tag filter');
select test_h.expect_error($$insert into public.media_assets (bucket, path, mime_type, size_bytes, checksum_sha256) values ('public-media', 'x.jpg', 'image/jpeg', 1, 'zz')$$, '23514', 'P153 checksum must be sha256 hex');
reset role;
select test_h.expect_true(exists (select 1 from pg_indexes where indexname = 'media_assets_search_idx' and indexdef like '%USING gin%'), 'P154 GIN index on media_assets.search');

-- ===========================================================================
-- 8. user_preferences
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.user_preferences where email_membership_updates$$, 1, 'P160 customer reads own preferences (membership updates default on)');
do $$ declare n int; begin
  update public.user_preferences set email_membership_updates = false where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: P161 A changed B preferences'; end if;
  update public.user_preferences set email_membership_updates = false;
  raise notice 'PASS: P161 customer cannot change another user''s preferences';
end $$;
select test_h.expect_count($$select 1 from public.user_preferences where not email_membership_updates$$, 1, 'P162 customer updates own email_membership_updates');
reset role;
select test_h.expect_true((select email_membership_updates from public.user_preferences where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'), 'P163 B preference unchanged');

-- ===========================================================================
-- 9. newsletter confirm / unsubscribe
-- ===========================================================================
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
-- the current app still writes the raw confirm_token: the hash is derived
insert into public.newsletter_subscribers (email, status, confirm_token) values ('n1@example.test', 'pending', 'raw-confirm-token-0001');
insert into public.newsletter_subscribers (email, status, confirm_token_hash, unsubscribe_token_hash) values
  ('n2@example.test', 'pending', encode(sha256('confirm-0002'::bytea), 'hex'), encode(sha256('unsub-0002'::bytea), 'hex'));
reset role;
select test_h.expect_true((select confirm_token_hash from public.newsletter_subscribers where email = 'n1@example.test') = encode(sha256('raw-confirm-token-0001'::bytea), 'hex'), 'P170 legacy raw confirm token gets a derived hash');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select 1 from public.newsletter_subscribers$$, '42501', 'P171 anon cannot read subscribers');
select test_h.expect_true(public.confirm_newsletter(encode(sha256('raw-confirm-token-0001'::bytea), 'hex')) = 'confirmed', 'P172 legacy token confirms via hash');
select test_h.expect_true(public.confirm_newsletter(encode(sha256('confirm-0002'::bytea), 'hex')) = 'confirmed', 'P173 confirm_newsletter confirms');
select test_h.expect_true(public.confirm_newsletter(encode(sha256('confirm-0002'::bytea), 'hex')) = 'confirmed', 'P174 confirm is idempotent');
select test_h.expect_true(public.confirm_newsletter(repeat('0', 64)) = 'invalid' and public.confirm_newsletter('not-a-hash') = 'invalid'
  and public.confirm_newsletter(null) = 'invalid', 'P175 unknown or malformed token gives the same "invalid"');
select test_h.expect_true(public.unsubscribe_newsletter(encode(sha256('unsub-0002'::bytea), 'hex')) = 'unsubscribed', 'P176 unsubscribe works');
select test_h.expect_true(public.unsubscribe_newsletter(encode(sha256('unsub-0002'::bytea), 'hex')) = 'unsubscribed', 'P177 unsubscribe is idempotent');
select test_h.expect_true(public.unsubscribe_newsletter(repeat('1', 64)) = 'invalid', 'P178 unknown unsubscribe token');
select test_h.expect_true(public.confirm_newsletter(encode(sha256('confirm-0002'::bytea), 'hex')) = 'invalid', 'P179 an old confirm link cannot re-subscribe');
reset role;
select test_h.expect_count($$select 1 from public.newsletter_subscribers where email = 'n1@example.test' and status = 'subscribed' and confirmed_at is not null and confirm_token is null$$, 1, 'P180 confirmed row state');
select test_h.expect_count($$select 1 from public.newsletter_subscribers where email = 'n2@example.test' and status = 'unsubscribed' and unsubscribed_at is not null$$, 1, 'P181 unsubscribed row state');

-- ===========================================================================
-- 10. orders.client_request_id idempotency
-- ===========================================================================
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_true((public.create_order(p_order => $j${
  "number":"FX-2612-1D000001","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb)
  ->> 'status') = 'awaiting_payment', 'P190 create_order(p_order) still works without a request id');
select test_h.expect_true((public.create_order($j${
  "number":"FX-2612-1D000002","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb,
  '1de00000-0000-4000-8000-000000000001') ->> 'number') = 'FX-2612-1D000002', 'P191 order with client_request_id created');
-- retry: a new order number from the client, same request id
select test_h.expect_true((select (r ->> 'number') = 'FX-2612-1D000002' and (r ->> 'replayed')::boolean from (select public.create_order($j${
  "number":"FX-2612-1D000003","user_id":"aaaaaaaa-0000-4000-8000-000000000001","email":"a@example.test","customer_name":"Cust A",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb,
  '1de00000-0000-4000-8000-000000000001') as r) x), 'P192 retry with the same client_request_id returns the existing order');
select test_h.expect_true((select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000511') = 8
  and not exists (select 1 from public.orders where number = 'FX-2612-1D000003'), 'P193 replay does not decrement stock or create an order');
select test_h.expect_error($q$select public.create_order($j${
  "number":"FX-2612-1D000004","email":"b@example.test","customer_name":"Cust B",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb,
  '1de00000-0000-4000-8000-000000000001')$q$, 'idempotency_conflict', 'P194 another buyer cannot reuse a client_request_id');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.create_order('{}'::jsonb, null)$$, '42501', 'P195 customer cannot call create_order(jsonb, uuid)');
reset role;

-- ===========================================================================
-- 11. payments: provider-scoped event uniqueness
-- ===========================================================================
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_true((public.set_order_payment_status('FX-2612-1D000001', 'paid', 'prova', 'evt_shared_0001', 3000, 'USD', '{}') ->> 'status') = 'processed', 'P200 provider A event processed');
select test_h.expect_true((public.set_order_payment_status('FX-2612-1D000002', 'paid', 'provb', 'evt_shared_0001', 3000, 'USD', '{}') ->> 'status') = 'processed', 'P201 same event id from provider B is not a duplicate');
select test_h.expect_true((public.set_order_payment_status('FX-2612-1D000002', 'paid', 'provb', 'evt_shared_0001', 3000, 'USD', '{}') ->> 'status') = 'duplicate', 'P202 same provider + event id is a duplicate');
reset role;
select test_h.expect_count($$select 1 from public.payments where provider_event_id = 'evt_shared_0001'$$, 2, 'P203 one row per (provider, event id)');
select test_h.expect_true(exists (select 1 from pg_constraint where conname = 'payments_provider_event_key' and contype = 'u')
  and not exists (select 1 from pg_constraint where conname = 'payments_provider_event_id_key'), 'P204 unique constraint is (provider, provider_event_id)');

-- ===========================================================================
-- 12. system_health
-- ===========================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select public.system_health()$$, '42501', 'P210 anon cannot call system_health');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.system_health()$$, 'forbidden', 'P211 customer cannot read system_health');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.system_health()$$, 'forbidden', 'P212 content_manager cannot read system_health');
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_true((select (h ->> 'db_size_bytes')::bigint > 0 and jsonb_array_length(h -> 'largest_tables') = 10
  and jsonb_array_length(h -> 'storage_buckets') = 4 and (h -> 'email_queue' ->> 'failed')::int = 1
  and (h -> 'app_errors_24h' ->> 'total')::int = 1 and h ->> 'last_payment_event_at' is not null
  from (select public.system_health() as h) x), 'P213 admin (security.view) reads system_health');
select test_h.expect_true(public.system_health()::text !~* '(secret|password|token|@example\.test)', 'P214 system_health contains no secrets or addresses');
reset role;

-- ===========================================================================
-- 13. my_sessions / revoke_my_session
-- ===========================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select * from public.my_sessions()$$, '42501', 'P220 anon cannot call my_sessions');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"5e550000-0000-4000-8000-0000000000a1"}';
select test_h.expect_count($$select 1 from public.my_sessions()$$, 2, 'P221 my_sessions lists only the caller''s sessions');
select test_h.expect_true((select is_current and ip = '192.0.2.10' from public.my_sessions() where id = '5e550000-0000-4000-8000-0000000000a1'), 'P222 current session flagged, ip as text');
select test_h.expect_true(not public.revoke_my_session('5e550000-0000-4000-8000-0000000000b1'), 'P223 cannot revoke another user''s session');
select test_h.expect_true(public.revoke_my_session('5e550000-0000-4000-8000-0000000000a2'), 'P224 revoke own other session');
select test_h.expect_count($$select 1 from public.my_sessions()$$, 1, 'P225 revoked session gone');
reset role;
select test_h.expect_true(exists (select 1 from auth.sessions where id = '5e550000-0000-4000-8000-0000000000b1'), 'P226 other user''s session untouched');
select test_h.expect_count($$select 1 from auth.refresh_tokens where session_id = '5e550000-0000-4000-8000-0000000000a2'$$, 0, 'P227 refresh tokens of the revoked session cascade');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'session.revoked' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 1, 'P228 session revocation audited');

-- ===========================================================================
-- 14. draw_giveaway_winner
-- ===========================================================================
insert into public.giveaways (id, slug, title, prize, starts_at, ends_at, eligibility, status, rules_approved_at, rules_approved_by) values
  ('91000000-0000-4000-8000-000000000001', 'test-closed', 'Test giveaway', 'Test prize', now() - interval '10 days', now() - interval '1 day', 'Test rules', 'closed', now() - interval '11 days', '5a000000-0000-4000-8000-000000000010'),
  ('91000000-0000-4000-8000-000000000002', 'test-open', 'Open giveaway', 'Test prize', now() - interval '1 day', now() + interval '5 days', 'Test rules', 'published', now() - interval '2 days', '5a000000-0000-4000-8000-000000000010');
insert into public.giveaway_entries (giveaway_id, name, email, email_normalized, country, disqualified) values
  ('91000000-0000-4000-8000-000000000001', 'Entrant One', 'e1@example.test', 'e1@example.test', 'CW', false),
  ('91000000-0000-4000-8000-000000000001', 'Entrant Two', 'e2@example.test', 'e2@example.test', 'CW', false),
  ('91000000-0000-4000-8000-000000000001', 'Entrant Three', 'e3@example.test', 'e3@example.test', 'CW', false),
  ('91000000-0000-4000-8000-000000000001', 'Entrant Four', 'e4@example.test', 'e4@example.test', 'CW', false),
  ('91000000-0000-4000-8000-000000000001', 'Entrant Banned', 'e5@example.test', 'e5@example.test', 'CW', true),
  ('91000000-0000-4000-8000-000000000002', 'Entrant Open', 'e6@example.test', 'e6@example.test', 'CW', false);
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 1)$$, '42501', 'P230 anon cannot draw');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 1)$$, 'forbidden', 'P231 customer cannot draw');
set local request.jwt.claims = '{"sub":"50000000-0000-4000-8000-000000000014","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 1)$$, 'forbidden', 'P232 store_manager cannot draw');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000002', 1)$$, 'entry window still open', 'P233 cannot draw while entries are open');
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 0)$$, 'invalid_n', 'P234 n must be 1..100');
select test_h.expect_true((select count(*) = 2 and bool_and(email like '%@example.test' and name is not null) and bool_and(name <> 'Entrant Banned')
  from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 2)), 'P235 content_manager draws 2 winners with names and emails, never a disqualified entry');
select test_h.expect_count($$select 1 from public.giveaway_winners where giveaway_id = '91000000-0000-4000-8000-000000000001' and drawn_by = 'c0000000-0000-4000-8000-000000000012'$$, 2, 'P236 giveaway_winners rows written with drawn_by');
select test_h.expect_true((select count(*) = 2 and bool_and(name <> 'Entrant Banned') from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 10)), 'P237 a redraw only picks remaining eligible entries');
select test_h.expect_error($$select * from public.draw_giveaway_winner('91000000-0000-4000-8000-000000000001', 1)$$, 'no_eligible_entries', 'P238 no eligible entries left');
select test_h.expect_count($$select 1 from public.giveaway_audit where giveaway_id = '91000000-0000-4000-8000-000000000001' and action = 'winner.drawn'$$, 2, 'P239 draws recorded in giveaway_audit');
reset role;
select test_h.expect_count($$select 1 from public.audit_logs where action = 'giveaway.winner_drawn' and actor_id = 'c0000000-0000-4000-8000-000000000012' and details::text !~ 'example\.test'$$, 2, 'P240 draws audited without email addresses');

-- ===========================================================================
-- 15. staff_reset_mfa
-- ===========================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select public.staff_reset_mfa('c0000000-0000-4000-8000-000000000012')$$, '42501', 'P250 anon cannot reset MFA');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.staff_reset_mfa('c0000000-0000-4000-8000-000000000012')$$, 'Super Administrator required', 'P251 admin (not super_admin) cannot reset MFA');
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.staff_reset_mfa('c0000000-0000-4000-8000-000000000012')$$, 'Super Administrator required', 'P252 super_admin without aal2 cannot reset MFA');
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.staff_reset_mfa('5a000000-0000-4000-8000-000000000010')$$, 'own MFA', 'P253 super_admin cannot reset own MFA');
select test_h.expect_true((select (r ->> 'factors_removed')::int = 1 and (r ->> 'sessions_revoked')::int = 1
  from (select public.staff_reset_mfa('c0000000-0000-4000-8000-000000000012') as r) x), 'P254 super_admin resets a staff member''s MFA and sessions');
reset role;
select test_h.expect_count($$select 1 from auth.mfa_factors where user_id = 'c0000000-0000-4000-8000-000000000012'$$, 0, 'P255 factors deleted');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'mfa.reset' and entity_id = 'c0000000-0000-4000-8000-000000000012' and actor_id = '5a000000-0000-4000-8000-000000000010'$$, 1, 'P256 MFA reset audited');

-- ===========================================================================
-- 16. expire_unpaid_orders
-- ===========================================================================
insert into public.discount_codes (code, type, value, active) values ('EXPIRETEST', 'fixed', 500, true);
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select public.create_order($j${
  "number":"FX-2612-E0000001","user_id":"bbbbbbbb-0000-4000-8000-000000000002","email":"b@example.test","customer_name":"Cust B",
  "fulfillment":"pickup","currency":"USD","discount_code":"EXPIRETEST","subtotal_usd_cents":6000,"discount_usd_cents":500,"shipping_usd_cents":0,"total_usd_cents":5500,"total_cents":5500,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":2}]}$j$::jsonb);
select public.create_order($j${
  "number":"FX-2612-E0000002","email":"b@example.test","customer_name":"Cust B",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb);
select public.create_order($j${
  "number":"FX-2612-E0000003","email":"b@example.test","customer_name":"Cust B","payment_provider":"sentoo",
  "fulfillment":"pickup","currency":"USD","subtotal_usd_cents":3000,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":3000,"total_cents":3000,
  "items":[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000511","unit_usd_cents":3000,"quantity":1}]}$j$::jsonb);
reset role;
update public.orders set created_at = now() - interval '8 days' where number in ('FX-2612-E0000001', 'FX-2612-E0000003');
-- stock now 8 - 2 - 1 - 1 = 4
select test_h.expect_true((select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000511') = 4
  and (select redemptions from public.discount_codes where code = 'EXPIRETEST') = 1, 'P260 expiry fixtures in place');
set local role authenticated;
set local request.jwt.claims = '{"sub":"5a000000-0000-4000-8000-000000000010","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select * from public.expire_unpaid_orders()$$, '42501', 'P261 staff cannot call expire_unpaid_orders');
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
select test_h.expect_error($$select * from public.expire_unpaid_orders(0)$$, 'invalid_days', 'P262 p_days validated');
insert into test_h.kv select 'expired', json_agg(x)::text from public.expire_unpaid_orders() x;
reset role;
select test_h.expect_true((select v::jsonb from test_h.kv where k = 'expired') @> '[{"order_number":"FX-2612-E0000001","email":"b@example.test"}]'
  and jsonb_array_length((select v::jsonb from test_h.kv where k = 'expired')) = 1, 'P263 expire_unpaid_orders returns only the old manual order, with its email');
select test_h.expect_true((select status from public.orders where number = 'FX-2612-E0000001') = 'cancelled'
  and (select status from public.orders where number = 'FX-2612-E0000002') = 'awaiting_payment'
  and (select status from public.orders where number = 'FX-2612-E0000003') = 'awaiting_payment', 'P264 recent and online-provider orders are left alone');
select test_h.expect_true((select quantity from public.inventory where variant_id = '00000000-0000-4000-a000-000000000511') = 6
  and (select redemptions from public.discount_codes where code = 'EXPIRETEST') = 0, 'P265 expiry releases stock and the discount redemption');
select test_h.expect_count($$select 1 from public.audit_logs where action = 'order.expired' and entity_id = 'FX-2612-E0000001'$$, 1, 'P266 expiry audited');

-- ===========================================================================
-- 17. subscription_requests, request_subscription, activate_subscription_manual
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.request_subscription('00000000-0000-4000-a000-000000000602')$$, 'plan_unavailable', 'P270 unapproved paid plan cannot be requested');
reset role;
update public.membership_plans set approved = true where key in ('vip', 'all_access');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select test_h.expect_error($$select public.request_subscription('00000000-0000-4000-a000-000000000602')$$, '42501', 'P271 anon cannot request a subscription');
select test_h.expect_error($$select 1 from public.subscription_requests$$, '42501', 'P272 anon has no access to subscription_requests');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_error($$select public.request_subscription('00000000-0000-4000-a000-000000000601')$$, 'plan_unavailable', 'P273 free plan cannot be requested');
insert into test_h.kv values ('req', public.request_subscription('00000000-0000-4000-a000-000000000602')::text);
select test_h.expect_true(public.request_subscription('00000000-0000-4000-a000-000000000602')::text = (select v from test_h.kv where k = 'req'), 'P274 request_subscription is idempotent');
select public.request_subscription('00000000-0000-4000-a000-000000000603');
select test_h.expect_count($$select 1 from public.subscription_requests$$, 2, 'P275 customer reads own requests');
select test_h.expect_error($$insert into public.subscription_requests (user_id, plan_id) values ('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602')$$, '42501', 'P276 customer cannot insert requests directly');
do $$ declare n int; begin
  update public.subscription_requests set status = 'rejected';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: P277 customer changed a request'; end if;
  raise notice 'PASS: P277 customer cannot change request status';
end $$;
select test_h.expect_error($$select public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-001')$$, 'forbidden', 'P278 customer cannot activate a subscription');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select test_h.expect_count($$select 1 from public.subscription_requests$$, 0, 'P279 another customer reads none of A''s requests');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-001')$$, 'forbidden', 'P280 content_manager (no finance.view) cannot activate');
set local request.jwt.claims = '{"sub":"f0000000-0000-4000-8000-000000000015","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-001')$$, 'forbidden', 'P281 finance_manager (no memberships.manage) cannot activate');
select test_h.expect_count($$select 1 from public.subscription_requests$$, 2, 'P282 finance_manager reads requests (finance.view)');
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000013","role":"authenticated","aal":"aal2"}';
select test_h.expect_count($$select 1 from public.subscription_requests$$, 0, 'P283 booking_manager reads no requests');
set local request.jwt.claims = '{"sub":"ad000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$select public.activate_subscription_manual('ad000000-0000-4000-8000-000000000011', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-000')$$, 'own membership', 'P284 staff cannot activate their own membership');
select test_h.expect_error($$select public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 0, 'BANK-REF-001')$$, 'invalid_period', 'P285 period validated');
select test_h.expect_true((public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-001') ->> 'action') = 'created', 'P286 admin activates a manual subscription');
select test_h.expect_error($$select public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 1, 'BANK-REF-001')$$, 'reference_already_used', 'P287 a bank reference activates only once');
select test_h.expect_true((public.activate_subscription_manual('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000602', 2, 'BANK-REF-002') ->> 'action') = 'extended', 'P288 second payment extends the subscription');
reset role;
select test_h.expect_true((select count(*) = 1 and bool_and(status = 'active' and provider = 'manual' and tier = 'vip'
  and current_period_end between now() + interval '2 months 27 days' and now() + interval '3 months 1 day')
  from public.subscriptions where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'P289 one active VIP subscription for 3 months');
select test_h.expect_count($$select 1 from public.payments where provider = 'manual' and type = 'manual.received' and subscription_id is not null and amount_cents in (500, 1000)$$, 2, 'P290 manual payments recorded against the subscription');
select test_h.expect_count($$select 1 from public.subscription_requests where plan_id = '00000000-0000-4000-a000-000000000602' and status = 'approved' and subscription_id is not null and decided_by = 'ad000000-0000-4000-8000-000000000011'$$, 1, 'P291 pending request marked approved');
select test_h.expect_count($$select 1 from public.audit_logs where action in ('subscription.manual_created', 'subscription.manual_extended') and actor_id = 'ad000000-0000-4000-8000-000000000011'$$, 2, 'P292 activation audited');
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select test_h.expect_true(public.has_tier('vip') and not public.has_tier('all_access'), 'P293 member now has VIP access');
set local request.jwt.claims = '{"sub":"c0000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}';
select test_h.expect_error($$update public.subscription_requests set status = 'approved' where plan_id = '00000000-0000-4000-a000-000000000603'$$, 'invalid_transition', 'P294 staff cannot approve without activation');
do $$ begin update public.subscription_requests set status = 'rejected', staff_note = 'No payment received' where plan_id = '00000000-0000-4000-a000-000000000603'; end $$;
select test_h.expect_count($$select 1 from public.subscription_requests where plan_id = '00000000-0000-4000-a000-000000000603' and status = 'rejected' and decided_by = 'c0000000-0000-4000-8000-000000000012' and decided_at is not null$$, 1, 'P295 memberships.manage rejects a request (decider recorded)');
select test_h.expect_error($$update public.subscription_requests set user_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, '42501', 'P296 staff cannot move a request to another user');
reset role;

-- ===========================================================================
-- 18. deleting a user who authored content (regression: ON DELETE SET NULL vs append-only guard)
-- ===========================================================================
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('2e000000-0000-4000-8000-000000000099', 'z@example.test', now(), '{}', 'authenticated', 'authenticated');
insert into public.user_roles (user_id, role_key) values ('2e000000-0000-4000-8000-000000000099', 'content_manager');
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select public.request_subscription('00000000-0000-4000-a000-000000000603');
set local request.jwt.claims = '{"sub":"2e000000-0000-4000-8000-000000000099","role":"authenticated","aal":"aal2"}';
do $$ begin
  update public.navigation_items set label = 'Music by Z' where href = '/music';
  update public.website_settings set value = '{"text": "Footer by Z"}' where key = 'footer';
  update public.subscription_requests set status = 'rejected' where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' and status = 'pending';
  insert into public.giveaway_audit (giveaway_id, actor_id, action) values ('91000000-0000-4000-8000-000000000001', '2e000000-0000-4000-8000-000000000099', 'note.added');
end $$;
select public.publish_page('9a9e0000-0000-4000-8000-000000000001');
reset role;
set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
insert into public.app_errors (level, scope, message, user_id_hash) values ('error', 'test', 'redacted', encode(sha256('2e000000-0000-4000-8000-000000000099'::bytea), 'hex'));
insert into public.email_deliveries (template, to_hash, to_masked, subject, idempotency_key)
values ('account.deleted', encode(sha256('z@example.test'::bytea), 'hex'), 'z***@e***.test', 'Test', 'account.deleted:test-z');
reset role;
select test_h.expect_true((select count(*) from public.content_revisions where created_by = '2e000000-0000-4000-8000-000000000099') = 2
  and (select published_by from public.pages where id = '9a9e0000-0000-4000-8000-000000000001') = '2e000000-0000-4000-8000-000000000099'
  and (select updated_by from public.website_settings where key = 'footer') = '2e000000-0000-4000-8000-000000000099'
  and exists (select 1 from public.subscription_requests where decided_by = '2e000000-0000-4000-8000-000000000099')
  and exists (select 1 from public.giveaway_audit where actor_id = '2e000000-0000-4000-8000-000000000099'),
  'P310 fixtures: user Z authored revisions, a publish, a setting, a request decision and a giveaway audit row');
-- exactly what the auth service does on account deletion / staff offboarding
do $$ declare n int; begin
  delete from auth.users where id = '2e000000-0000-4000-8000-000000000099';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: P311 user not deleted'; end if;
  raise notice 'PASS: P311 deleting a user who authored content succeeds';
end $$;
select test_h.expect_true((select count(*) from public.content_revisions where created_by is null and entity = 'navigation_items'
  and snapshot ->> 'label' = 'Music by Z') = 1 and (select count(*) from public.content_revisions where entity = 'website_settings' and entity_id = 'footer'
  and created_by is null and snapshot -> 'value' ->> 'text' = 'Footer by Z') = 1, 'P312 revisions kept, author anonymised (created_by null)');
select test_h.expect_true((select published_by is null and status = 'published' from public.pages where id = '9a9e0000-0000-4000-8000-000000000001')
  and (select updated_by is null from public.website_settings where key = 'footer')
  and exists (select 1 from public.subscription_requests where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' and status = 'rejected' and decided_by is null)
  and exists (select 1 from public.giveaway_audit where action = 'note.added' and actor_id is null), 'P313 other actor columns anonymised, rows kept');
select test_h.expect_true(exists (select 1 from public.app_errors where scope = 'test' and user_id_hash = encode(sha256('2e000000-0000-4000-8000-000000000099'::bytea), 'hex'))
  and exists (select 1 from public.email_deliveries where idempotency_key = 'account.deleted:test-z'), 'P314 app_errors and email_deliveries rows unaffected (hashed, no FK)');
select test_h.expect_count($$select 1 from public.content_revisions where created_by = '2e000000-0000-4000-8000-000000000099'$$, 0, 'P315 no revision still names the deleted user');
select test_h.expect_error($$update public.content_revisions set created_by = null, note = 'tampered' where created_by is not null$$, 'append-only', 'P316 nulling the actor together with another column is still refused');
select test_h.expect_error($$update public.content_revisions set created_by = 'c0000000-0000-4000-8000-000000000012' where created_by is null$$, 'append-only', 'P317 setting an actor is refused');

-- ===========================================================================
-- 19. structural checks
-- ===========================================================================
select test_h.expect_count($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity$$, 0, 'P300 RLS enabled on every public table');
select test_h.expect_true(exists (select 1 from pg_indexes where tablename = 'audit_logs' and indexdef like '%(actor_id, created_at DESC)%')
  and exists (select 1 from pg_indexes where tablename = 'audit_logs' and indexdef like '%(entity, entity_id)%'), 'P301 audit_logs indexes present');
select test_h.expect_count($$select 1 from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace
  and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])$$, 0, 'P302 every foreign key has an index');
select test_h.expect_count($$select 1 from pg_attribute a where a.attname = 'deleted_at' and not a.attisdropped
  and a.attrelid in ('public.releases'::regclass, 'public.tracks'::regclass, 'public.videos'::regclass, 'public.events'::regclass,
    'public.services'::regclass, 'public.products'::regclass, 'public.product_variants'::regclass, 'public.sponsors'::regclass,
    'public.collaborations'::regclass, 'public.exclusive_content'::regclass, 'public.media_assets'::regclass, 'public.pages'::regclass,
    'public.page_sections'::regclass, 'public.membership_benefits'::regclass, 'public.beat_prices'::regclass,
    'public.discount_codes'::regclass, 'public.beats'::regclass)$$, 17, 'P303 deleted_at on all 17 content tables');

rollback;
\o
\echo 'ALL PHASE C TESTS PASSED'
