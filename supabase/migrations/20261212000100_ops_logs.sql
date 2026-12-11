-- =============================================================================
-- FIXERR MUSIC: 20261212000100 operational logs (Phase C, WP1)
--   email_deliveries  outbound email log + retry queue (masked recipient + sha256 hash)
--   app_errors        application error log (message already redacted by the app), append-only
--   purge_expired_logs()  retention purge (service_role only): app_errors 90 days,
--                         email_deliveries 12 months (docs/DATA_RETENTION.md)
-- Forward-only. Owner: database-architect.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- email_deliveries
-- -----------------------------------------------------------------------------
create table public.email_deliveries (
  id                  uuid primary key default gen_random_uuid(),
  template            text not null check (template ~ '^[a-z0-9][a-z0-9_.-]{1,59}$'),
  -- sha256 hex of the lower-cased address: lets support find "all mail to X" without storing X
  to_hash             text not null check (to_hash ~ '^[0-9a-f]{64}$'),
  -- display form only, e.g. "j***@e***.test"; the full address is never stored here
  to_masked           text not null check (length(to_masked) between 3 and 254),
  subject             text not null check (length(subject) between 1 and 300),
  provider            text not null default 'resend' check (provider ~ '^[a-z_]{2,30}$'),
  provider_message_id text check (provider_message_id is null or length(provider_message_id) <= 200),
  status              text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'bounced', 'suppressed')),
  attempts            integer not null default 0 check (attempts between 0 and 100),
  last_error_code     text check (last_error_code is null or length(last_error_code) <= 120),
  next_attempt_at     timestamptz,
  related_entity      text check (related_entity is null or related_entity ~ '^[a-z_]{2,60}$'),
  related_id          text check (related_id is null or length(related_id) <= 200),
  -- caller-chosen key (e.g. "order.paid:FX-2612-…"); a retry with the same key is a no-op
  idempotency_key     text unique check (idempotency_key is null or length(idempotency_key) between 8 and 200),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
comment on table public.email_deliveries is 'Outbound email log and retry queue. Recipient stored only masked + sha256(lower(email)). Kept 12 months.';
create index email_deliveries_queue_idx on public.email_deliveries (status, next_attempt_at);
create index email_deliveries_created_idx on public.email_deliveries (created_at);
create index email_deliveries_to_hash_idx on public.email_deliveries (to_hash, created_at desc);
create index email_deliveries_related_idx on public.email_deliveries (related_entity, related_id);

alter table public.email_deliveries enable row level security;
create policy email_deliveries_select_security on public.email_deliveries for select to authenticated
  using ((select public.has_permission('security.view')));
-- writes: service_role only (no policies for anon/authenticated; privileges revoked as well)
revoke all on public.email_deliveries from anon;
revoke insert, update, delete, truncate on public.email_deliveries from authenticated;
grant select on public.email_deliveries to authenticated;
grant select, insert, update on public.email_deliveries to service_role;
revoke delete, truncate on public.email_deliveries from service_role;  -- purge only via purge_expired_logs()

select private.attach_standard_triggers('public.email_deliveries'::regclass);

-- -----------------------------------------------------------------------------
-- app_errors (append-only)
-- -----------------------------------------------------------------------------
create table public.app_errors (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  level        text not null default 'error' check (level in ('debug', 'info', 'warn', 'error', 'fatal')),
  scope        text not null check (length(scope) between 1 and 80),
  code         text check (code is null or length(code) <= 120),
  message      text not null check (length(message) between 1 and 2000),  -- redacted by src/lib/log.ts
  request_id   text check (request_id is null or length(request_id) <= 100),
  path         text check (path is null or (path ~ '^/' and length(path) <= 300)),
  user_id_hash text check (user_id_hash is null or user_id_hash ~ '^[0-9a-f]{16,64}$'),
  digest       text check (digest is null or length(digest) <= 100)
);
comment on table public.app_errors is 'Application error log. Append-only; no raw user ids, emails or secrets. Kept 90 days.';
create index app_errors_created_idx on public.app_errors (created_at desc);
create index app_errors_level_idx on public.app_errors (level, created_at desc);
create index app_errors_request_idx on public.app_errors (request_id);

-- Append-only, like audit_logs: UPDATE always refused; DELETE only inside the retention purge.
create or replace function private.append_only_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('fixerr.retention_purge', true), '') = 'on' then
    return old;
  end if;
  raise exception '% is append-only (% refused)', tg_table_name, tg_op using errcode = 'insufficient_privilege';
end;
$$;
create trigger trg_app_errors_append_only before update or delete on public.app_errors
  for each row execute function private.append_only_guard();
create trigger trg_app_errors_no_truncate before truncate on public.app_errors
  for each statement execute function private.append_only_guard();

alter table public.app_errors enable row level security;
create policy app_errors_select_security on public.app_errors for select to authenticated
  using ((select public.has_permission('security.view')));
revoke all on public.app_errors from anon;
revoke insert, update, delete, truncate on public.app_errors from authenticated;
grant select on public.app_errors to authenticated;
revoke update, delete, truncate on public.app_errors from service_role;
grant select, insert on public.app_errors to service_role;

-- -----------------------------------------------------------------------------
-- Retention purge for the two logs (service_role; scheduled by the app cron)
-- -----------------------------------------------------------------------------
create or replace function public.purge_expired_logs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_err int;
  n_mail int;
begin
  perform set_config('fixerr.retention_purge', 'on', true);
  delete from public.app_errors where created_at < now() - interval '90 days';
  get diagnostics n_err = row_count;
  delete from public.email_deliveries where created_at < now() - interval '12 months';
  get diagnostics n_mail = row_count;
  perform set_config('fixerr.retention_purge', '', true);
  perform private.audit(null, 'retention.purge_logs', 'app_errors', null,
    jsonb_build_object('app_errors', n_err, 'email_deliveries', n_mail));
  return jsonb_build_object('app_errors', n_err, 'email_deliveries', n_mail);
end;
$$;
revoke execute on function public.purge_expired_logs() from public, anon, authenticated;
grant execute on function public.purge_expired_logs() to service_role;
