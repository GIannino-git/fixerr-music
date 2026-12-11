-- =============================================================================
-- FIXERR MUSIC: 0200 auth, users, RBAC, audit
-- Source of truth for roles/permissions: docs/ROLE_PERMISSION_MATRIX.md
-- No passwords or MFA secrets are stored here: Supabase Auth owns credentials.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Reference tables
-- ---------------------------------------------------------------------------
create table public.roles (
  key         text primary key check (key ~ '^[a-z_]{2,40}$'),
  name        text not null check (length(name) between 2 and 80),
  description text,
  is_staff    boolean not null default false,
  -- Derived roles (vip_member) are never stored in user_roles.
  assignable  boolean not null default true,
  rank        integer not null unique check (rank >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.roles is 'RBAC roles. Seeded from docs/ROLE_PERMISSION_MATRIX.md. Lower rank = more privileged.';

create table public.permissions (
  key         text primary key check (key ~ '^[a-z]+\.[a-z]+$'),
  description text not null,
  is_staff    boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.role_permissions (
  role_key       text not null references public.roles(key) on update cascade on delete cascade,
  permission_key text not null references public.permissions(key) on update cascade on delete cascade,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (role_key, permission_key)
);
create index role_permissions_permission_idx on public.role_permissions (permission_key);

-- ---------------------------------------------------------------------------
-- Profiles and user-owned data
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text check (email is null or (email = lower(email) and length(email) <= 254)),
  display_name  text check (display_name is null or length(display_name) between 1 and 60),
  avatar_url    text check (avatar_url is null or avatar_url ~ '^https://'),
  locale        text not null default 'en' check (locale in ('en', 'pap', 'nl', 'es')),
  status        text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  status_reason text check (status_reason is null or length(status_reason) <= 500),
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_deleted_consistency check ((status = 'deleted') = (deleted_at is not null))
);
comment on table public.profiles is 'One row per auth.users row. No credentials. Roles live in user_roles (there is deliberately no role column).';
create index profiles_status_idx on public.profiles (status);
create index profiles_email_idx on public.profiles (email);

create table public.user_roles (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role_key   text not null references public.roles(key) on update cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role_key)
);
create index user_roles_role_idx on public.user_roles (role_key);
create index user_roles_granted_by_idx on public.user_roles (granted_by);

create table public.user_preferences (
  user_id              uuid primary key references public.profiles(id) on delete cascade,
  preferred_currency   char(3) not null default 'USD' check (private.is_supported_currency(preferred_currency)),
  email_order_updates  boolean not null default true,
  email_booking_updates boolean not null default true,
  email_marketing      boolean not null default false,
  theme                text not null default 'system' check (theme in ('system', 'dark', 'light')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.user_consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  consent_type text not null check (consent_type in ('terms', 'privacy', 'marketing_email', 'analytics', 'cookies', 'giveaway_rules')),
  document_version text not null check (length(document_version) between 1 and 40),
  granted      boolean not null,
  source       text not null default 'web' check (source in ('web', 'admin', 'import')),
  ip_hash      text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{16,64}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.user_consents is 'Append-only consent log. Withdrawal = a new row with granted = false.';
create index user_consents_user_idx on public.user_consents (user_id, consent_type, created_at desc);

create table public.user_addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  label          text check (label is null or length(label) <= 40),
  recipient_name text not null check (length(recipient_name) between 2 and 120),
  line1          text not null check (length(line1) between 2 and 200),
  line2          text check (line2 is null or length(line2) <= 200),
  city           text not null check (length(city) between 1 and 100),
  region         text check (region is null or length(region) <= 100),
  postal_code    text check (postal_code is null or length(postal_code) <= 20),
  country_code   char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  phone          text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,32}$'),
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index user_addresses_user_idx on public.user_addresses (user_id);
create unique index user_addresses_one_default on public.user_addresses (user_id) where is_default;

create table public.account_status_history (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  from_status text check (from_status in ('active', 'suspended', 'deleted')),
  to_status   text not null check (to_status in ('active', 'suspended', 'deleted')),
  reason      text check (reason is null or length(reason) <= 500),
  changed_by  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index account_status_history_user_idx on public.account_status_history (user_id, created_at desc);
create index account_status_history_changed_by_idx on public.account_status_history (changed_by);

create table public.staff_invitations (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email = lower(email) and length(email) between 3 and 254),
  role_key    text not null references public.roles(key) on update cascade,
  invited_by  uuid references public.profiles(id) on delete set null,
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at  timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint staff_invitations_not_both check (not (accepted_at is not null and revoked_at is not null)),
  constraint staff_invitations_expiry check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);
comment on table public.staff_invitations is 'Staff invites. Only the SHA-256 hex of the token is stored; the raw token is never persisted.';
create index staff_invitations_email_idx on public.staff_invitations (email);
create index staff_invitations_role_idx on public.staff_invitations (role_key);
create index staff_invitations_invited_by_idx on public.staff_invitations (invited_by);
create index staff_invitations_accepted_by_idx on public.staff_invitations (accepted_by);
create unique index staff_invitations_one_open on public.staff_invitations (email, role_key)
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  -- No FK on purpose: audit rows must survive account deletion and may never be updated.
  actor_id   uuid,
  action     text not null check (length(action) between 2 and 80),
  entity     text not null check (length(entity) between 1 and 80),
  entity_id  text check (entity_id is null or length(entity_id) <= 200),
  details    jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  ip_hash    text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{16,64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);

create or replace function private.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('fixerr.audit_purge', true), '') = 'on' then
    return old;  -- retention purge only (see docs/DATA_RETENTION.md); needs table-owner privileges
  end if;
  raise exception 'audit_logs is append-only (% refused)', tg_op using errcode = 'insufficient_privilege';
end;
$$;
create trigger trg_audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function private.audit_logs_immutable();
create trigger trg_audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.audit_logs_immutable();

-- Internal writer used by every definer function in this schema.
create or replace function private.audit(p_actor uuid, p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}'::jsonb, p_ip_hash text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity, entity_id, details, ip_hash)
  values (p_actor, p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb), p_ip_hash);
$$;

-- ---------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER, empty search_path)
-- ---------------------------------------------------------------------------
create or replace function public.current_user_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.status from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active');
$$;

create or replace function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.roles r on r.key = ur.role_key
    join public.role_permissions rp on rp.role_key = r.key
    join public.permissions pe on pe.key = rp.permission_key
    where p.id = auth.uid()
      and p.status = 'active'
      and pe.key = p_permission
      and (not pe.is_staff or coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
  );
$$;
comment on function public.has_permission(text) is 'True only for an active profile holding a role with the permission, and (for staff permissions) an aal2 session.';

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1 from public.profiles p
       join public.user_roles ur on ur.user_id = p.id
       join public.roles r on r.key = ur.role_key
       where p.id = auth.uid() and p.status = 'active' and r.is_staff
     );
$$;

create or replace function public.my_permissions()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct pe.key
  from public.profiles p
  join public.user_roles ur on ur.user_id = p.id
  join public.role_permissions rp on rp.role_key = ur.role_key
  join public.permissions pe on pe.key = rp.permission_key
  where p.id = auth.uid()
    and p.status = 'active'
    and (not pe.is_staff or coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
  order by 1;
$$;

create or replace function public.my_roles()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select ur.role_key from public.user_roles ur
  join public.profiles p on p.id = ur.user_id
  where ur.user_id = auth.uid() and p.status = 'active'
  order by 1;
$$;

create or replace function private.holds_role(p_user uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = p_user and role_key = p_role);
$$;

-- Audit writer for application code. Actor is always auth.uid().
create or replace function public.write_audit_log(p_action text, p_entity text, p_entity_id text, p_meta jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  perform private.audit(auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_meta, '{}'::jsonb));
end;
$$;

-- Server-side variant (service_role only): the server passes the verified actor and IP hash.
create or replace function public.write_audit_log_as(p_actor_id uuid, p_action text, p_entity text, p_entity_id text, p_meta jsonb, p_ip_hash text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.audit(p_actor_id, p_action, p_entity, p_entity_id, coalesce(p_meta, '{}'::jsonb), p_ip_hash);
$$;

-- ---------------------------------------------------------------------------
-- Last active super_admin guard (roles, suspension, deletion)
-- ---------------------------------------------------------------------------
create or replace function private.other_active_super_admins(p_excluding uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id
  where ur.role_key = 'super_admin' and p.status = 'active' and ur.user_id <> p_excluding;
$$;

create or replace function private.guard_last_super_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_check boolean := false;
begin
  -- serialise concurrent removals so two sessions cannot each remove "the other" super_admin
  perform pg_catalog.pg_advisory_xact_lock(hashtext('fixerr.super_admin_guard'));
  if tg_table_name = 'user_roles' then
    v_user := old.user_id;
    v_check := old.role_key = 'super_admin'
      and (tg_op = 'DELETE' or new.role_key <> 'super_admin' or new.user_id <> old.user_id)
      and exists (select 1 from public.profiles where id = old.user_id and status = 'active');
  elsif tg_table_name = 'profiles' then
    v_user := old.id;
    v_check := old.status = 'active'
      and (tg_op = 'DELETE' or new.status <> 'active')
      and private.holds_role(old.id, 'super_admin');
  end if;
  if v_check and private.other_active_super_admins(v_user) = 0 then
    raise exception 'last_super_admin: the last active Super Administrator cannot be removed, suspended or deleted'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger trg_user_roles_last_super_admin before update or delete on public.user_roles
  for each row execute function private.guard_last_super_admin();
create trigger trg_profiles_last_super_admin before update of status or delete on public.profiles
  for each row execute function private.guard_last_super_admin();

-- vip_member is derived from subscriptions and can never be stored.
create or replace function private.user_roles_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select r.assignable from public.roles r where r.key = new.role_key) then
    raise exception 'role_not_assignable: % is derived and cannot be granted', new.role_key using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger trg_user_roles_validate before insert or update on public.user_roles
  for each row execute function private.user_roles_validate();

-- ---------------------------------------------------------------------------
-- Profile column guard + status history
-- ---------------------------------------------------------------------------
create or replace function private.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- end users / staff through PostgREST may only edit presentation fields;
  -- status and email change through set_account_status / the auth sync trigger.
  if current_user in ('authenticated', 'anon') then
    if new.id <> old.id or new.status is distinct from old.status or new.status_reason is distinct from old.status_reason
       or new.email is distinct from old.email or new.deleted_at is distinct from old.deleted_at
       or new.created_at is distinct from old.created_at then
      raise exception 'profile_field_protected: use set_account_status()' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function private.profiles_guard();

create or replace function private.profiles_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.account_status_history (user_id, from_status, to_status, reason, changed_by)
    values (new.id, old.status, new.status, new.status_reason, auth.uid());
  end if;
  return new;
end;
$$;
create trigger trg_profiles_status_history after update of status on public.profiles
  for each row execute function private.profiles_status_history();

-- ---------------------------------------------------------------------------
-- Sign-up: profile + registered_user ONLY. Any role in metadata is ignored.
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', '')), '');
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'en');
begin
  if v_name is not null then
    v_name := left(regexp_replace(v_name, '[[:cntrl:]<>]', '', 'g'), 60);
  end if;
  if v_locale not in ('en', 'pap', 'nl', 'es') then v_locale := 'en'; end if;
  insert into public.profiles (id, email, display_name, locale)
  values (new.id, lower(new.email), nullif(v_name, ''), v_locale);
  insert into public.user_roles (user_id, role_key) values (new.id, 'registered_user');
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Role management
-- ---------------------------------------------------------------------------
-- Who may grant/revoke what (matrix footnote 1):
--   super_admin: any assignable staff role
--   admin:       content_manager, booking_manager, store_manager only
create or replace function private.can_manage_role(p_actor uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_role not in (select key from public.roles where is_staff and assignable) then false
    when private.holds_role(p_actor, 'super_admin') then true
    when private.holds_role(p_actor, 'admin') then p_role in ('content_manager', 'booking_manager', 'store_manager')
    else false
  end;
$$;

create or replace function public.assign_role(p_user_id uuid, p_role_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null or not public.has_permission('admins.manage') then
    raise exception 'forbidden: admins.manage required' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = v_actor then
    raise exception 'forbidden: you cannot change your own roles' using errcode = 'insufficient_privilege';
  end if;
  if not private.can_manage_role(v_actor, p_role_key) then
    raise exception 'forbidden: you may not grant role %', p_role_key using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    raise exception 'target_not_active' using errcode = 'check_violation';
  end if;
  insert into public.user_roles (user_id, role_key, granted_by) values (p_user_id, p_role_key, v_actor)
  on conflict (user_id, role_key) do nothing;
  perform private.audit(v_actor, 'role.assigned', 'user_roles', p_user_id::text, jsonb_build_object('role', p_role_key));
end;
$$;

create or replace function public.revoke_role(p_user_id uuid, p_role_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null or not public.has_permission('admins.manage') then
    raise exception 'forbidden: admins.manage required' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = v_actor then
    raise exception 'forbidden: you cannot change your own roles' using errcode = 'insufficient_privilege';
  end if;
  if not private.can_manage_role(v_actor, p_role_key) then
    raise exception 'forbidden: you may not revoke role %', p_role_key using errcode = 'insufficient_privilege';
  end if;
  delete from public.user_roles where user_id = p_user_id and role_key = p_role_key;  -- last-super-admin trigger applies
  perform private.audit(v_actor, 'role.revoked', 'user_roles', p_user_id::text, jsonb_build_object('role', p_role_key));
end;
$$;

create or replace function public.set_account_status(p_user_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_old text;
  v_target_staff boolean;
begin
  if v_actor is null or not public.has_permission('users.manage') then
    raise exception 'forbidden: users.manage required' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = v_actor then
    raise exception 'forbidden: you cannot change your own account status' using errcode = 'insufficient_privilege';
  end if;
  if p_status not in ('active', 'suspended', 'deleted') then
    raise exception 'invalid_status' using errcode = 'check_violation';
  end if;
  select status into v_old from public.profiles where id = p_user_id for update;
  if v_old is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  select exists (select 1 from public.user_roles ur join public.roles r on r.key = ur.role_key where ur.user_id = p_user_id and r.is_staff)
    into v_target_staff;
  if v_target_staff then
    if not public.has_permission('admins.manage') then
      raise exception 'forbidden: admins.manage required for staff accounts' using errcode = 'insufficient_privilege';
    end if;
    -- an admin may only act on staff they could manage (no acting on admins/super_admins/finance)
    if exists (select 1 from public.user_roles ur join public.roles r on r.key = ur.role_key
               where ur.user_id = p_user_id and r.is_staff and not private.can_manage_role(v_actor, ur.role_key)) then
      raise exception 'forbidden: target holds a role you cannot manage' using errcode = 'insufficient_privilege';
    end if;
  end if;
  update public.profiles
     set status = p_status,
         status_reason = left(p_reason, 500),
         deleted_at = case when p_status = 'deleted' then coalesce(deleted_at, now()) else null end
   where id = p_user_id;  -- guard + history triggers fire here
  perform private.audit(v_actor, 'account.status_changed', 'profiles', p_user_id::text,
    jsonb_build_object('from', v_old, 'to', p_status, 'reason', left(p_reason, 500)));
end;
$$;

-- Provisioning (service_role only): backs the CLI provisioning script.
create or replace function public.provision_super_admin(p_email text, p_force boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select u.id into v_user from auth.users u
   where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null;
  if v_user is null then
    raise exception 'user_not_found_or_unverified: create the account and verify the email first' using errcode = 'no_data_found';
  end if;
  if not exists (select 1 from public.profiles where id = v_user and status = 'active') then
    raise exception 'profile_not_active' using errcode = 'check_violation';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(hashtext('fixerr.super_admin_guard'));
  if exists (select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
             where ur.role_key = 'super_admin' and p.status = 'active') and not p_force then
    raise exception 'super_admin_exists: pass p_force => true to add another' using errcode = 'unique_violation';
  end if;
  insert into public.user_roles (user_id, role_key, granted_by) values (v_user, 'super_admin', null)
  on conflict (user_id, role_key) do nothing;
  perform private.audit(null, 'role.provisioned', 'user_roles', v_user::text,
    jsonb_build_object('role', 'super_admin', 'forced', p_force, 'via', 'provision_super_admin'));
  return v_user;
end;
$$;

-- Staff invitations
create or replace function public.create_staff_invitation(p_email text, p_role_key text, p_token_hash text, p_expires_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_email text := lower(btrim(p_email));
begin
  if v_actor is null or not public.has_permission('admins.manage') then
    raise exception 'forbidden: admins.manage required' using errcode = 'insufficient_privilege';
  end if;
  if not private.can_manage_role(v_actor, p_role_key) then
    raise exception 'forbidden: you may not invite role %', p_role_key using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.profiles where id = v_actor and email = v_email) then
    raise exception 'forbidden: you cannot invite yourself' using errcode = 'insufficient_privilege';
  end if;
  if p_expires_at <= now() or p_expires_at > now() + interval '30 days' then
    raise exception 'invalid_expiry' using errcode = 'check_violation';
  end if;
  insert into public.staff_invitations (email, role_key, invited_by, token_hash, expires_at)
  values (v_email, p_role_key, v_actor, lower(p_token_hash), p_expires_at)
  returning id into v_id;
  perform private.audit(v_actor, 'staff.invited', 'staff_invitations', v_id::text,
    jsonb_build_object('role', p_role_key, 'email', v_email));
  return v_id;
end;
$$;

create or replace function public.accept_staff_invitation(p_token_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  inv public.staff_invitations%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = 'insufficient_privilege'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'mfa_required' using errcode = 'insufficient_privilege';
  end if;
  if not public.is_active_user() then raise exception 'account_not_active' using errcode = 'insufficient_privilege'; end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  select * into inv from public.staff_invitations where token_hash = lower(p_token_hash) for update;
  if inv.id is null or inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now()
     or v_email is null or inv.email <> v_email then
    raise exception 'invitation_invalid' using errcode = 'check_violation';  -- one message: no oracle
  end if;
  -- the inviter was authorised at invite time; require they are still an active account
  if inv.invited_by is null or not exists (select 1 from public.profiles where id = inv.invited_by and status = 'active') then
    raise exception 'invitation_invalid' using errcode = 'check_violation';
  end if;
  update public.staff_invitations set accepted_at = now(), accepted_by = v_uid where id = inv.id;
  insert into public.user_roles (user_id, role_key, granted_by) values (v_uid, inv.role_key, inv.invited_by)
  on conflict (user_id, role_key) do nothing;
  perform private.audit(v_uid, 'staff.invitation_accepted', 'staff_invitations', inv.id::text,
    jsonb_build_object('role', inv.role_key, 'invited_by', inv.invited_by));
  return inv.role_key;
end;
$$;

create or replace function public.revoke_staff_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('admins.manage') then
    raise exception 'forbidden: admins.manage required' using errcode = 'insufficient_privilege';
  end if;
  update public.staff_invitations set revoked_at = now()
   where id = p_invitation_id and accepted_at is null and revoked_at is null
     and private.can_manage_role(auth.uid(), role_key);
  if not found then raise exception 'not_found_or_forbidden' using errcode = 'no_data_found'; end if;
  perform private.audit(auth.uid(), 'staff.invitation_revoked', 'staff_invitations', p_invitation_id::text, '{}'::jsonb);
end;
$$;

-- Audit changes to the permission matrix itself (roles.manage).
create or replace function private.role_permissions_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.audit(auth.uid(), 'role_permission.' || lower(tg_op), 'role_permissions',
    coalesce(new.role_key, old.role_key) || ':' || coalesce(new.permission_key, old.permission_key), '{}'::jsonb);
  return coalesce(new, old);
end;
$$;

-- ---------------------------------------------------------------------------
-- Seed the matrix (reference data, required in every environment)
-- ---------------------------------------------------------------------------
insert into public.roles (key, name, is_staff, assignable, rank, description) values
  ('super_admin',     'Super Administrator', true,  true,  0, 'Provisioning script or another Super Administrator'),
  ('admin',           'Administrator',       true,  true, 10, 'Granted by a Super Administrator'),
  ('finance_manager', 'Finance Manager',     true,  true, 20, 'Granted by a Super Administrator'),
  ('store_manager',   'Store Manager',       true,  true, 30, 'Granted by a Super Administrator or Administrator'),
  ('booking_manager', 'Booking Manager',     true,  true, 40, 'Granted by a Super Administrator or Administrator'),
  ('content_manager', 'Content Manager',     true,  true, 50, 'Granted by a Super Administrator or Administrator'),
  ('vip_member',      'VIP Member',          false, false, 80, 'Derived from an active VIP-tier subscription. Never assigned by hand'),
  ('registered_user', 'Registered User',     false, true, 90, 'Automatic on sign-up');

with m(perm, descr, roles) as (values
  ('dashboard.view',      'Open /admin overview',                                   array['super_admin','admin','content_manager','booking_manager','store_manager','finance_manager']),
  ('analytics.view',      'View traffic and conversion analytics',                  array['super_admin','admin','content_manager','store_manager','finance_manager']),
  ('users.view',          'View customer profiles',                                 array['super_admin','admin','booking_manager','store_manager','finance_manager']),
  ('users.manage',        'Suspend, reactivate and edit customer accounts',         array['super_admin','admin']),
  ('admins.manage',       'Invite staff, assign and remove staff roles',            array['super_admin','admin']),
  ('roles.manage',        'Change which permissions a role has',                    array['super_admin']),
  ('security.view',       'Read audit and security logs',                           array['super_admin','admin']),
  ('security.manage',     'Security settings (MFA policy, sessions, lockouts)',     array['super_admin']),
  ('settings.manage',     'System settings, payment provider, integrations',        array['super_admin']),
  ('modules.manage',      'Enable or disable optional website modules',             array['super_admin','admin']),
  ('branding.manage',     'Logo, colours, social links, contact information',       array['super_admin','admin']),
  ('content.manage',      'Pages, homepage, biography, navigation',                 array['super_admin','admin','content_manager']),
  ('media.manage',        'Media library uploads and deletions',                    array['super_admin','admin','content_manager']),
  ('music.manage',        'Releases, tracks, credits, streaming links, beats',      array['super_admin','admin','content_manager']),
  ('videos.manage',       'Video library',                                          array['super_admin','admin','content_manager']),
  ('events.manage',       'Events and event media',                                 array['super_admin','admin']),
  ('bookings.manage',     'Booking requests, status, notes, availability',          array['super_admin','admin','booking_manager']),
  ('quotations.manage',   'Quotations and studio service requests',                 array['super_admin','admin','booking_manager']),
  ('messages.manage',     'Contact messages, collaborations, sponsors',             array['super_admin','admin','booking_manager']),
  ('store.manage',        'Products, variants, inventory, discount codes',          array['super_admin','admin','store_manager']),
  ('orders.view',         'Read orders and order items',                            array['super_admin','admin','store_manager','finance_manager']),
  ('orders.manage',       'Fulfilment, shipments, order status',                    array['super_admin','admin','store_manager']),
  ('memberships.manage',  'Membership plans, benefits, exclusive content',          array['super_admin','admin','content_manager']),
  ('giveaways.manage',    'Giveaways, entries, winner draws',                       array['super_admin','admin','content_manager']),
  ('newsletter.manage',   'Newsletter subscribers and exports',                     array['super_admin','admin','content_manager']),
  ('seo.manage',          'SEO settings and metadata',                              array['super_admin','admin','content_manager']),
  ('translations.manage', 'Translations and review status',                         array['super_admin','admin','content_manager']),
  ('finance.view',        'Financial reports, payments, transactions',              array['super_admin','admin','finance_manager']),
  ('finance.refund',      'Record and approve refunds',                             array['super_admin','finance_manager'])
), ins as (
  insert into public.permissions (key, description) select perm, descr from m returning key
)
insert into public.role_permissions (role_key, permission_key)
select r, m.perm from m cross join lateral unnest(m.roles) as r;

-- audit trigger attached after the seed so the seed itself is not logged per row
create trigger trg_role_permissions_audit after insert or update or delete on public.role_permissions
  for each row execute function private.role_permissions_audit();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_consents enable row level security;
alter table public.user_addresses enable row level security;
alter table public.account_status_history enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.audit_logs enable row level security;

-- Role/permission catalogue: readable by any signed-in user (needed for UI); changes need roles.manage.
create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);
create policy role_permissions_insert on public.role_permissions for insert to authenticated
  with check ((select public.has_permission('roles.manage')));
create policy role_permissions_delete on public.role_permissions for delete to authenticated
  using ((select public.has_permission('roles.manage')));

-- Profiles
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy profiles_select_staff on public.profiles for select to authenticated
  using ((select public.has_permission('users.view')));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (id = (select auth.uid()));
create policy profiles_update_staff on public.profiles for update to authenticated
  using ((select public.has_permission('users.manage')) and id <> (select auth.uid()))
  with check ((select public.has_permission('users.manage')));

-- user_roles: read own; staff with users.view or admins.manage read all. Writes only via definer functions.
create policy user_roles_select_own on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy user_roles_select_staff on public.user_roles for select to authenticated
  using ((select public.has_permission('users.view')) or (select public.has_permission('admins.manage')));

-- Own private rows
create policy user_preferences_own on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');

create policy user_consents_select_own on public.user_consents for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy user_consents_insert_own on public.user_consents for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'web' and (select public.current_user_status()) = 'active');
create policy user_consents_select_staff on public.user_consents for select to authenticated
  using ((select public.has_permission('users.manage')));

create policy user_addresses_own on public.user_addresses for all to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active')
  with check (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy user_addresses_select_staff on public.user_addresses for select to authenticated
  using ((select public.has_permission('orders.manage')) or (select public.has_permission('users.manage')));

create policy account_status_history_select_own on public.account_status_history for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy account_status_history_select_staff on public.account_status_history for select to authenticated
  using ((select public.has_permission('users.view')));

create policy staff_invitations_select_staff on public.staff_invitations for select to authenticated
  using ((select public.has_permission('admins.manage')));

create policy audit_logs_select_security on public.audit_logs for select to authenticated
  using ((select public.has_permission('security.view')));

-- Column/statement privileges
revoke insert, update, delete, truncate on public.audit_logs from anon, authenticated, service_role;
grant select on public.audit_logs to service_role;
revoke insert, update, delete on public.user_roles, public.staff_invitations, public.account_status_history from anon, authenticated;
revoke all on public.profiles from anon;
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, locale) on public.profiles to authenticated;
revoke update, delete on public.user_consents from anon, authenticated;

-- Function execute privileges
revoke execute on function public.provision_super_admin(text, boolean) from public, anon, authenticated;
grant execute on function public.provision_super_admin(text, boolean) to service_role;
revoke execute on function public.write_audit_log_as(uuid, text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.write_audit_log_as(uuid, text, text, text, jsonb, text) to service_role;
revoke execute on function public.write_audit_log(text, text, text, jsonb) from public, anon;
grant execute on function public.write_audit_log(text, text, text, jsonb) to authenticated, service_role;
revoke execute on function public.assign_role(uuid, text), public.revoke_role(uuid, text),
  public.set_account_status(uuid, text, text), public.create_staff_invitation(text, text, text, timestamptz),
  public.accept_staff_invitation(text), public.revoke_staff_invitation(uuid), public.my_permissions(), public.my_roles()
  from public, anon;
grant execute on function public.assign_role(uuid, text), public.revoke_role(uuid, text),
  public.set_account_status(uuid, text, text), public.create_staff_invitation(text, text, text, timestamptz),
  public.accept_staff_invitation(text), public.revoke_staff_invitation(uuid), public.my_permissions(), public.my_roles()
  to authenticated;

select private.attach_standard_triggers(t) from unnest(array[
  'public.roles', 'public.permissions', 'public.role_permissions', 'public.profiles', 'public.user_roles',
  'public.user_preferences', 'public.user_consents', 'public.user_addresses', 'public.account_status_history',
  'public.staff_invitations'
]::regclass[]) t;
-- audit_logs deliberately has no updated_at trigger: updates are refused outright.
