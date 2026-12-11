-- =============================================================================
-- FIXERR MUSIC: 20261212000800 fix: deleting a user who authored CMS revisions
--
-- Regression from 20261212000300: content_revisions.created_by references profiles
-- ON DELETE SET NULL. That referential action is an UPDATE, and the append-only guard
-- refused every UPDATE, so deleting the auth user failed ("Database error deleting
-- user", SQLSTATE 42501). This broke account deletion (D-013) and staff offboarding.
--
-- Fix (chosen over dropping the FK): the guard now allows exactly one kind of UPDATE:
-- created_by goes from a value to NULL and every other column is unchanged. This is what
-- the ON DELETE SET NULL cascade does. It anonymises the author, consistent with immediate
-- anonymisation (D-013). Revision snapshots carry no user ids: updated_by and published_by
-- are stripped by the revision trigger. API roles still have no UPDATE privilege on the
-- table, so they cannot use this path.
--
-- Review of the other append-only / immutable tables (no change needed):
--   audit_logs        actor_id has no FK by design (survives deletion)
--   app_errors        user_id_hash only, no FK
--   email_deliveries  to_hash / to_masked only, no FK
--   giveaway_audit, inventory_movements, booking_status_history, payments, refunds:
--                     immutability by privileges only, no refusing trigger; SET NULL cascades work
--   subscription_requests, pages, website_settings, giveaways, profiles: guard triggers act
--                     only for anon/authenticated, so cascades run by the owner pass
-- Forward-only. Owner: database-architect.
-- =============================================================================

create or replace function private.content_revisions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('fixerr.revision_prune', true), '') = 'on' then
    return old;
  end if;
  -- ON DELETE SET NULL from profiles: only the actor is cleared, nothing else may change
  if tg_op = 'UPDATE' and old.created_by is not null and new.created_by is null
     and (to_jsonb(new) - 'created_by') = (to_jsonb(old) - 'created_by') then
    return new;
  end if;
  raise exception 'content_revisions is append-only (% refused)', tg_op using errcode = 'insufficient_privilege';
end;
$$;
revoke execute on function private.content_revisions_guard() from public, anon, authenticated, service_role;
