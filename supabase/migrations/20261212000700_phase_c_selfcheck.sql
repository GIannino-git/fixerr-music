-- =============================================================================
-- FIXERR MUSIC: 20261212000700 Phase C hardening re-check
-- Re-runs the 1200 self-checks over the new objects and adds an FK-index check.
-- audit_logs (actor_id, created_at desc) and (entity, entity_id) already exist (0200).
-- Forward-only. Owner: database-architect.
-- =============================================================================

-- New tables: no TRUNCATE / REFERENCES / TRIGGER for API roles (default privileges from 1200
-- already cover tables created afterwards; repeated here explicitly).
revoke truncate, references, trigger on public.email_deliveries, public.app_errors, public.content_revisions,
  public.subscription_requests from anon, authenticated;

-- Private helpers stay non-executable by API roles, except the pure helpers used by CHECKs,
-- policies and generated columns.
revoke execute on all functions in schema private from public, anon, authenticated, service_role;
grant execute on function private.is_supported_currency(char), private.is_public_placeholder(jsonb),
  private.media_search_text(text, text, text, text[])
  to anon, authenticated, service_role;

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

  -- every single-column FK in public has an index starting with that column
  select string_agg(c.conrelid::regclass::text || '.' || a.attname, ', ') into bad
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]);
  if bad is not null then raise exception 'foreign keys without an index: %', bad; end if;

  -- no SECURITY DEFINER function in public is executable by anon unless intended
  select string_agg(p.oid::regprocedure::text, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
     and p.proname not in ('has_permission', 'is_staff', 'has_tier', 'current_user_status', 'is_active_user',
                           'exclusive_content_teasers', 'published_page', 'published_pages',
                           'confirm_newsletter', 'unsubscribe_newsletter');
  if bad is not null then raise exception 'definer functions executable by anon: %', bad; end if;
end $$;
