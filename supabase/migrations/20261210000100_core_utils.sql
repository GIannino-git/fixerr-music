-- =============================================================================
-- FIXERR MUSIC: 0100 core utilities
-- Forward-only. Owner: database-architect.
-- Creates the `private` schema (never exposed through the Data API) and the
-- generic trigger functions used by every later migration.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
-- USAGE is needed because CHECK constraints and invoker triggers call pure helpers here.
-- EXECUTE is revoked from PUBLIC by default for every function in this schema, so API
-- roles can only run the helpers explicitly granted below. The schema is not exposed by PostgREST.
grant usage on schema private to anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;

-- updated_at maintenance --------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Placeholder guard -------------------------------------------------------------
-- CLAUDE.md: "Unverified content stays a marked placeholder and is not published."
-- A row with is_placeholder = true may not be published / active / available,
-- unless the session sets fixerr.allow_placeholder_publish = 'on'. Only the
-- development seed does that (supabase/seed.sql); PostgREST clients cannot set GUCs.
create or replace function private.is_public_placeholder(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce((j ->> 'is_placeholder')::boolean, false)
     and (coalesce((j ->> 'published')::boolean, false)
          or coalesce((j ->> 'active')::boolean, false)
          or coalesce(j ->> 'status', '') in ('available', 'published'));
$$;

create or replace function private.block_placeholder_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  j jsonb := to_jsonb(new);
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
begin
  -- blocks the TRANSITION into "placeholder and publicly visible" (insert or update)
  if private.is_public_placeholder(j)
     and (o is null or not private.is_public_placeholder(o))
     and coalesce(current_setting('fixerr.allow_placeholder_publish', true), '') <> 'on'
  then
    raise exception 'placeholder_not_publishable: % rows marked is_placeholder cannot be published', tg_table_name
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Helper used only by migrations to attach the standard triggers.
create or replace function private.attach_standard_triggers(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
declare
  has_updated boolean;
  has_placeholder boolean;
  tname text := (select c.relname from pg_catalog.pg_class c where c.oid = p_table);
begin
  select exists (select 1 from pg_catalog.pg_attribute where attrelid = p_table and attname = 'updated_at' and not attisdropped)
    into has_updated;
  select exists (select 1 from pg_catalog.pg_attribute where attrelid = p_table and attname = 'is_placeholder' and not attisdropped)
    into has_placeholder;
  if has_updated and not exists (select 1 from pg_catalog.pg_trigger where tgrelid = p_table and tgname = 'trg_set_updated_at') then
    execute format('create trigger trg_set_updated_at before update on %s for each row execute function private.set_updated_at()', p_table);
  end if;
  if has_placeholder and not exists (select 1 from pg_catalog.pg_trigger where tgrelid = p_table and tgname = 'trg_block_placeholder_publish') then
    execute format('create trigger trg_block_placeholder_publish before insert or update on %s for each row execute function private.block_placeholder_publish()', p_table);
  end if;
  perform tname;
end;
$$;

-- Currency rule used across all money columns: integer minor units (bigint),
-- ISO 4217 char(3). The business currently trades in USD and XCG
-- (Caribbean guilder, pegged 1.79 XCG per USD).
create or replace function private.is_supported_currency(p char)
returns boolean
language sql
immutable
set search_path = ''
as $$ select p in ('USD', 'XCG') $$;

revoke execute on all functions in schema private from public;
grant execute on function private.is_supported_currency(char), private.is_public_placeholder(jsonb)
  to anon, authenticated, service_role;
