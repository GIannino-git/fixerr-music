-- =============================================================================
-- FIXERR MUSIC: 1200 hardening and self-checks
-- =============================================================================

-- TRUNCATE bypasses RLS; REFERENCES/TRIGGER are never needed by API roles.
do $$
declare t record;
begin
  for t in select c.oid::regclass as rel from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') loop
    execute format('revoke truncate, references, trigger on %s from anon, authenticated', t.rel);
  end loop;
end $$;

alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
-- New functions are not executable by anon/authenticated until explicitly granted.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Helper functions used inside RLS policies must stay callable by API roles.
grant execute on function public.has_permission(text), public.is_staff(), public.has_tier(text),
  public.current_user_status(), public.is_active_user(), public.booking_transition_allowed(text, text),
  public.website_setting_permission(text) to anon, authenticated;
revoke execute on function public.exclusive_content_teasers() from public;
grant execute on function public.exclusive_content_teasers() to anon, authenticated;

-- Migration helpers are not needed at runtime.
drop function private.add_staff_policy(regclass, text);

-- Self-checks: fail the migration if any public table lacks RLS, an updated_at trigger,
-- or if a SECURITY DEFINER function in public/private lacks a fixed search_path.
do $$
declare bad text;
begin
  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if bad is not null then raise exception 'RLS not enabled on: %', bad; end if;

  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'audit_logs'
     and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'updated_at')
     and not exists (select 1 from pg_trigger tg where tg.tgrelid = c.oid and tg.tgname = 'trg_set_updated_at');
  if bad is not null then raise exception 'updated_at trigger missing on: %', bad; end if;

  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'created_at');
  if bad is not null then raise exception 'created_at missing on: %', bad; end if;

  select string_agg(p.oid::regprocedure::text, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not coalesce(p.proconfig @> array['search_path=""'], false);
  if bad is not null then raise exception 'SECURITY DEFINER without search_path='''': %', bad; end if;

  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce(c.reloptions @> array['security_invoker=true'], false);
  if bad is not null then raise exception 'views without security_invoker: %', bad; end if;
end $$;

-- Private schema: only the pure helpers are executable by API roles (granted in 0100).
revoke execute on all functions in schema private from public, anon, authenticated, service_role;
grant execute on function private.is_supported_currency(char), private.is_public_placeholder(jsonb)
  to anon, authenticated, service_role;
