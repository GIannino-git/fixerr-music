-- =============================================================================
-- FIXERR MUSIC: 20261212000600 admin and account RPCs, manual subscriptions (Phase C, WP1)
--   system_health()                         security.view
--   my_sessions() / revoke_my_session(id)   the caller's own auth sessions
--   draw_giveaway_winner(giveaway_id, n)    giveaways.manage, audited
--   staff_reset_mfa(target)                 super_admin (admins.manage + super_admin role), audited
--   subscription_requests table
--   request_subscription(plan)              signed-in active user
--   activate_subscription_manual(...)       memberships.manage AND finance.view, audited
-- Forward-only. Owner: database-architect.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- system_health: sizes and queue/age indicators only. No secrets, no personal data.
-- -----------------------------------------------------------------------------
create or replace function public.system_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('security.view') then
    raise exception 'forbidden: security.view required' using errcode = 'insufficient_privilege';
  end if;
  return jsonb_build_object(
    'generated_at', now(),
    'db_size_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'largest_tables', coalesce((
      select jsonb_agg(jsonb_build_object('table', t.relname, 'total_bytes', t.bytes, 'row_estimate', t.row_est) order by t.bytes desc)
        from (select c.relname, pg_catalog.pg_total_relation_size(c.oid) as bytes, greatest(c.reltuples, 0)::bigint as row_est
                from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relkind in ('r', 'p')
               order by 2 desc limit 10) t), '[]'::jsonb),
    'storage_buckets', coalesce((
      select jsonb_agg(jsonb_build_object('bucket', b.id, 'objects', coalesce(s.n, 0), 'bytes', coalesce(s.bytes, 0)) order by b.id)
        from storage.buckets b
        left join (select o.bucket_id, count(*) as n, sum(coalesce((o.metadata ->> 'size')::bigint, 0)) as bytes
                     from storage.objects o group by o.bucket_id) s on s.bucket_id = b.id), '[]'::jsonb),
    'email_queue', jsonb_build_object(
      'queued', (select count(*) from public.email_deliveries where status = 'queued'),
      'failed', (select count(*) from public.email_deliveries where status = 'failed'),
      'oldest_queued_or_failed_at', (select min(created_at) from public.email_deliveries where status in ('queued', 'failed'))),
    'last_payment_event_at', (select max(created_at) from public.payments where type <> 'manual.received'),
    'app_errors_24h', jsonb_build_object(
      'total', (select count(*) from public.app_errors where created_at >= now() - interval '24 hours'),
      'error_or_fatal', (select count(*) from public.app_errors where created_at >= now() - interval '24 hours' and level in ('error', 'fatal')))
  );
end;
$$;
revoke execute on function public.system_health() from public, anon;
grant execute on function public.system_health() to authenticated;

-- -----------------------------------------------------------------------------
-- Own sessions. Reads auth.sessions for auth.uid() only.
-- revoke_my_session deletes the auth.sessions row, which is what GoTrue's own logout
-- does; refresh tokens and MFA AMR claims cascade (FKs verified locally). The access
-- token already issued for that session stays valid until it expires (JWT expiry,
-- default 1 hour): PostgREST does not look sessions up. See DATABASE_SECURITY.md.
-- -----------------------------------------------------------------------------
create or replace function public.my_sessions()
returns table (id uuid, created_at timestamptz, updated_at timestamptz, refreshed_at timestamptz,
               user_agent text, ip text, aal text, is_current boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.created_at, s.updated_at, s.refreshed_at::timestamptz, left(s.user_agent, 300), host(s.ip), s.aal::text,
         s.id::text = coalesce(auth.jwt() ->> 'session_id', '')
    from auth.sessions s
   where s.user_id = auth.uid() and auth.uid() is not null
   order by coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) desc;
$$;

create or replace function public.revoke_my_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_hit int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = 'insufficient_privilege'; end if;
  delete from auth.sessions where id = p_session_id and user_id = v_uid;
  get diagnostics v_hit = row_count;
  if v_hit > 0 then
    perform private.audit(v_uid, 'session.revoked', 'auth.sessions', p_session_id::text,
      jsonb_build_object('self', p_session_id::text = coalesce(auth.jwt() ->> 'session_id', '')));
  end if;
  return v_hit > 0;
end;
$$;
revoke execute on function public.my_sessions(), public.revoke_my_session(uuid) from public, anon;
grant execute on function public.my_sessions(), public.revoke_my_session(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Giveaway draw. Random order uses gen_random_uuid() (strong randomness), not random().
-- Only after the entry window closed; never a draft; rules must be approved.
-- Returns names and emails so staff can contact winners; the audit rows store entry ids only.
-- -----------------------------------------------------------------------------
create or replace function public.draw_giveaway_winner(p_giveaway_id uuid, p_n integer default 1)
returns table (entry_id uuid, name text, email text, country text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.giveaways%rowtype;
  v_actor uuid := auth.uid();
  v_ids uuid[];
  v_eligible int;
begin
  if not public.has_permission('giveaways.manage') then
    raise exception 'forbidden: giveaways.manage required' using errcode = 'insufficient_privilege';
  end if;
  if p_n is null or p_n < 1 or p_n > 100 then
    raise exception 'invalid_n: 1..100' using errcode = 'check_violation';
  end if;
  select * into g from public.giveaways where id = p_giveaway_id for update;
  if g.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if g.status = 'draft' or g.rules_approved_at is null then
    raise exception 'giveaway_not_drawable: draft or rules not approved' using errcode = 'check_violation';
  end if;
  if g.ends_at > now() then
    raise exception 'giveaway_not_drawable: entry window still open' using errcode = 'check_violation';
  end if;
  select count(*) into v_eligible from public.giveaway_entries e
   where e.giveaway_id = g.id and not e.disqualified and not e.is_winner and e.anonymised_at is null;
  if v_eligible = 0 then
    raise exception 'no_eligible_entries' using errcode = 'no_data_found';
  end if;

  select array_agg(x.id) into v_ids from (
    select e.id from public.giveaway_entries e
     where e.giveaway_id = g.id and not e.disqualified and not e.is_winner and e.anonymised_at is null
     order by gen_random_uuid()
     limit p_n
       for update) x;
  -- winner mirror trigger inserts giveaway_winners with drawn_by = auth.uid()
  update public.giveaway_entries e set is_winner = true where e.id = any (v_ids);

  insert into public.giveaway_audit (giveaway_id, actor_id, action, details)
  values (g.id, (select p.id from public.profiles p where p.id = v_actor), 'winner.drawn',
          jsonb_build_object('requested', p_n, 'drawn', cardinality(v_ids), 'eligible', v_eligible, 'entry_ids', to_jsonb(v_ids)));
  perform private.audit(v_actor, 'giveaway.winner_drawn', 'giveaways', g.id::text,
    jsonb_build_object('requested', p_n, 'drawn', cardinality(v_ids), 'eligible', v_eligible, 'entry_ids', to_jsonb(v_ids)));

  return query
    select e.id, e.name, e.email, e.country from public.giveaway_entries e
     where e.id = any (v_ids) order by e.name;
end;
$$;
revoke execute on function public.draw_giveaway_winner(uuid, integer) from public, anon;
grant execute on function public.draw_giveaway_winner(uuid, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Staff MFA reset (lost authenticator). Super Administrator only, never yourself.
-- Deletes the target's auth.mfa_factors (challenges and recovery codes cascade) AND all of
-- the target's auth.sessions, so no existing aal2 session survives the reset. The target
-- signs in again and must enrol a new factor before any staff permission works (aal2).
-- The supported alternative is the Auth admin API (auth.admin.mfa.deleteFactor); see
-- DATABASE_SECURITY.md for why this function is used and when to switch.
-- -----------------------------------------------------------------------------
create or replace function public.staff_reset_mfa(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  n_factors int;
  n_sessions int;
begin
  if v_actor is null or not public.has_permission('admins.manage') or not private.holds_role(v_actor, 'super_admin') then
    raise exception 'forbidden: Super Administrator required' using errcode = 'insufficient_privilege';
  end if;
  if p_target = v_actor then
    raise exception 'forbidden: you cannot reset your own MFA' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles where id = p_target) then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;
  delete from auth.mfa_factors where user_id = p_target;
  get diagnostics n_factors = row_count;
  delete from auth.sessions where user_id = p_target;
  get diagnostics n_sessions = row_count;
  perform private.audit(v_actor, 'mfa.reset', 'profiles', p_target::text,
    jsonb_build_object('factors_removed', n_factors, 'sessions_revoked', n_sessions));
  return jsonb_build_object('factors_removed', n_factors, 'sessions_revoked', n_sessions);
end;
$$;
revoke execute on function public.staff_reset_mfa(uuid) from public, anon;
grant execute on function public.staff_reset_mfa(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Membership requests (manual / bank-transfer flow)
-- -----------------------------------------------------------------------------
create table public.subscription_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  plan_id         uuid not null references public.membership_plans(id) on update cascade,
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  staff_note      text check (staff_note is null or length(staff_note) <= 1000),
  decided_by      uuid references public.profiles(id) on delete set null,
  decided_at      timestamptz,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint subscription_requests_decided check (status = 'pending' or decided_at is not null)
);
comment on table public.subscription_requests is 'A member asks for a paid plan; staff activate it after the bank transfer arrives (activate_subscription_manual).';
create unique index subscription_requests_one_pending on public.subscription_requests (user_id, plan_id) where status = 'pending';
create index subscription_requests_user_idx on public.subscription_requests (user_id, created_at desc);
create index subscription_requests_plan_idx on public.subscription_requests (plan_id);
create index subscription_requests_status_idx on public.subscription_requests (status, created_at);
create index subscription_requests_decided_by_idx on public.subscription_requests (decided_by);
create index subscription_requests_subscription_idx on public.subscription_requests (subscription_id);

-- Staff may only reject (approval happens inside activate_subscription_manual).
create or replace function private.subscription_requests_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.user_id <> old.user_id or new.plan_id <> old.plan_id or new.subscription_id is distinct from old.subscription_id
       or new.created_at <> old.created_at then
      raise exception 'subscription_request_field_protected' using errcode = 'insufficient_privilege';
    end if;
    if new.status is distinct from old.status then
      if old.status <> 'pending' or new.status <> 'rejected' then
        raise exception 'subscription_request_invalid_transition: use activate_subscription_manual() to approve'
          using errcode = 'check_violation';
      end if;
      new.decided_by := auth.uid();
      new.decided_at := now();
    elsif new.decided_by is distinct from old.decided_by or new.decided_at is distinct from old.decided_at then
      raise exception 'subscription_request_field_protected' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_subscription_requests_guard before update on public.subscription_requests
  for each row execute function private.subscription_requests_guard();

alter table public.subscription_requests enable row level security;
create policy subscription_requests_select_own on public.subscription_requests for select to authenticated
  using (user_id = (select auth.uid()) and (select public.current_user_status()) = 'active');
create policy subscription_requests_select_staff on public.subscription_requests for select to authenticated
  using ((select public.has_permission('memberships.manage')) or (select public.has_permission('finance.view')));
create policy subscription_requests_update_staff on public.subscription_requests for update to authenticated
  using ((select public.has_permission('memberships.manage')))
  with check ((select public.has_permission('memberships.manage')));
revoke all on public.subscription_requests from anon;
revoke insert, update, delete, truncate on public.subscription_requests from authenticated;
grant select on public.subscription_requests to authenticated;
grant update (status, staff_note) on public.subscription_requests to authenticated;

select private.attach_standard_triggers('public.subscription_requests'::regclass);

create or replace function public.request_subscription(p_plan uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  pl public.membership_plans%rowtype;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  select * into pl from public.membership_plans where id = p_plan;
  if pl.id is null or not pl.active or not pl.approved or pl.price_cents = 0 then
    raise exception 'plan_unavailable' using errcode = 'check_violation';
  end if;
  select id into v_id from public.subscription_requests where user_id = v_uid and plan_id = p_plan and status = 'pending';
  if v_id is not null then return v_id; end if;  -- idempotent
  insert into public.subscription_requests (user_id, plan_id) values (v_uid, p_plan)
  on conflict (user_id, plan_id) where status = 'pending' do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.subscription_requests where user_id = v_uid and plan_id = p_plan and status = 'pending';
  end if;
  return v_id;
end;
$$;
revoke execute on function public.request_subscription(uuid) from public, anon;
grant execute on function public.request_subscription(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Manual activation after a bank transfer. Requires memberships.manage AND finance.view
-- (in the matrix: super_admin and admin). Confirming that money arrived is a finance act,
-- so content managers (memberships.manage only) cannot hand out paid access, and finance
-- managers (finance.view only) cannot change memberships.
-- p_reference (bank reference) is recorded as a 'manual.received' payment with
-- provider_event_id 'manual:sub:<reference>': the same reference cannot activate twice.
-- Extends an active subscription on the same plan; otherwise creates a new one.
-- -----------------------------------------------------------------------------
create or replace function public.activate_subscription_manual(p_user uuid, p_plan uuid, p_period_months integer, p_reference text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  pl public.membership_plans%rowtype;
  sub public.subscriptions%rowtype;
  v_ref text := btrim(coalesce(p_reference, ''));
  v_amount bigint;
  v_start timestamptz;
  v_end timestamptz;
  v_action text;
  v_req uuid;
begin
  if v_actor is null or not public.has_permission('memberships.manage') or not public.has_permission('finance.view') then
    raise exception 'forbidden: memberships.manage and finance.view required' using errcode = 'insufficient_privilege';
  end if;
  if p_user = v_actor then
    raise exception 'forbidden: you cannot activate your own membership' using errcode = 'insufficient_privilege';
  end if;
  if p_period_months is null or p_period_months < 1 or p_period_months > 24 then
    raise exception 'invalid_period: 1..24 months' using errcode = 'check_violation';
  end if;
  if length(v_ref) not between 3 and 120 or v_ref ~ '[[:cntrl:]]' then
    raise exception 'invalid_reference' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and status = 'active') then
    raise exception 'target_not_active' using errcode = 'check_violation';
  end if;
  select * into pl from public.membership_plans where id = p_plan;
  if pl.id is null or not pl.active or not pl.approved or pl.price_cents = 0 then
    raise exception 'plan_unavailable' using errcode = 'check_violation';
  end if;
  if pl.interval = 'year' and p_period_months % 12 <> 0 then
    raise exception 'invalid_period: yearly plans need a multiple of 12 months' using errcode = 'check_violation';
  end if;
  v_amount := case when pl.interval = 'year' then pl.price_cents * (p_period_months / 12) else pl.price_cents * p_period_months end;

  perform pg_catalog.pg_advisory_xact_lock(hashtext('fixerr.subscription:' || p_user::text));
  select * into sub from public.subscriptions
   where user_id = p_user and plan_id = p_plan and status in ('active', 'trialing')
     and (current_period_end is null or current_period_end > now())
   order by current_period_end desc nulls first
   limit 1
   for update;
  if sub.id is not null then
    v_start := coalesce(sub.current_period_end, now());
    v_end := v_start + make_interval(months => p_period_months);
    update public.subscriptions set current_period_end = v_end, cancel_at_period_end = false, cancelled_at = null
     where id = sub.id;
    v_action := 'extended';
  else
    v_start := now();
    v_end := v_start + make_interval(months => p_period_months);
    insert into public.subscriptions (user_id, plan_id, status, price_cents, currency, current_period_start,
                                      current_period_end, provider)
    values (p_user, p_plan, 'active', pl.price_cents, pl.currency, v_start, v_end, 'manual')
    returning * into sub;
    v_action := 'created';
  end if;

  begin
    insert into public.payments (subscription_id, provider, provider_event_id, type, amount_cents, currency, recorded_by, raw)
    values (sub.id, 'manual', 'manual:sub:' || v_ref, 'manual.received', v_amount, pl.currency, v_actor,
            jsonb_build_object('reference', v_ref, 'months', p_period_months, 'plan', pl.key));
  exception when unique_violation then
    raise exception 'reference_already_used: this bank reference already activated a membership' using errcode = 'unique_violation';
  end;

  update public.subscription_requests
     set status = 'approved', decided_by = v_actor, decided_at = now(), subscription_id = sub.id
   where user_id = p_user and plan_id = p_plan and status = 'pending'
  returning id into v_req;

  perform private.audit(v_actor, 'subscription.manual_' || v_action, 'subscriptions', sub.id::text,
    jsonb_build_object('user_id', p_user, 'plan', pl.key, 'months', p_period_months, 'amount_cents', v_amount,
                       'currency', pl.currency, 'reference', v_ref, 'period_end', v_end, 'request_id', v_req));
  return jsonb_build_object('subscription_id', sub.id, 'action', v_action, 'current_period_end', v_end,
                            'amount_cents', v_amount, 'currency', pl.currency, 'request_id', v_req);
end;
$$;
revoke execute on function public.activate_subscription_manual(uuid, uuid, integer, text) from public, anon;
grant execute on function public.activate_subscription_manual(uuid, uuid, integer, text) to authenticated;
