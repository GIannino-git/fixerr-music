-- =============================================================================
-- FIXERR MUSIC: 20261212000400 media metadata + search, preferences, newsletter tokens (Phase C, WP1)
-- Forward-only. Owner: database-architect.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- media_assets: metadata and full-text search
-- width / height already exist (0400); deleted_at was added in 20261212000200.
-- -----------------------------------------------------------------------------
alter table public.media_assets
  add column title text check (title is null or length(title) <= 200),
  add column tags text[] not null default '{}' check (cardinality(tags) <= 30),
  add column thumbnail_path text check (thumbnail_path is null or (thumbnail_path !~ '^/' and thumbnail_path !~ '\.\.' and length(thumbnail_path) <= 500)),
  add column checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  add column replaced_at timestamptz;

-- array_to_string is only STABLE; this wrapper is safe to mark IMMUTABLE for text[] input.
create or replace function private.media_search_text(p_title text, p_alt text, p_credit text, p_tags text[])
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_title, '') || ' ' || coalesce(p_alt, '') || ' ' || coalesce(p_credit, '') || ' '
      || coalesce(pg_catalog.array_to_string(p_tags, ' '), '');
$$;
grant execute on function private.media_search_text(text, text, text, text[]) to anon, authenticated, service_role;

-- 'simple' configuration: content is multilingual (en, pap, nl, es), so no stemming.
alter table public.media_assets
  add column search tsvector generated always as
    (to_tsvector('simple'::regconfig, private.media_search_text(title, alt_text, credit, tags))) stored;
create index media_assets_search_idx on public.media_assets using gin (search);
create index media_assets_tags_idx on public.media_assets using gin (tags);
create index media_assets_checksum_idx on public.media_assets (checksum_sha256);

-- -----------------------------------------------------------------------------
-- user_preferences: membership update emails. Own-row RLS (user_preferences_own,
-- FOR ALL, active profile) from 0200 already covers read and update.
-- -----------------------------------------------------------------------------
alter table public.user_preferences
  add column email_membership_updates boolean not null default true;

-- -----------------------------------------------------------------------------
-- newsletter_subscribers: hashed confirm + unsubscribe tokens
-- unsubscribed_at already exists (0900).
--
-- Migration path for the confirm token (no app breakage):
--   Phase 1 (this migration): confirm_token_hash added and back-filled; a trigger derives
--     it from any confirm_token the current app still writes. The raw column is kept
--     (nullable) so the existing confirm route keeps working.
--   Phase 2 (after the app switches to confirm_newsletter(p_token_hash) and stores only
--     the hash): a later migration nulls confirm_token, drops the derive trigger and adds
--     CHECK (confirm_token is null). Pending tokens keep working because their hash exists.
-- -----------------------------------------------------------------------------
alter table public.newsletter_subscribers
  add column confirm_token_hash text unique check (confirm_token_hash is null or confirm_token_hash ~ '^[0-9a-f]{64}$'),
  add column unsubscribe_token_hash text unique check (unsubscribe_token_hash is null or unsubscribe_token_hash ~ '^[0-9a-f]{64}$');

update public.newsletter_subscribers
   set confirm_token_hash = encode(sha256(convert_to(confirm_token, 'UTF8')), 'hex')
 where confirm_token is not null and confirm_token_hash is null;

create or replace function private.newsletter_derive_token_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.confirm_token is not null
     and (tg_op = 'INSERT' or new.confirm_token is distinct from old.confirm_token) then
    new.confirm_token_hash := encode(pg_catalog.sha256(convert_to(new.confirm_token, 'UTF8')), 'hex');
  end if;
  return new;
end;
$$;
create trigger trg_newsletter_derive_token_hash before insert or update of confirm_token on public.newsletter_subscribers
  for each row execute function private.newsletter_derive_token_hash();

-- Token RPCs (anon). The token is the only input; replies never say whether an address exists.
-- Return values: 'confirmed' | 'invalid'  and  'unsubscribed' | 'invalid'.
create or replace function public.confirm_newsletter(p_token_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_status text;
begin
  if p_token_hash is null or lower(p_token_hash) !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;
  select id, status into v_id, v_status from public.newsletter_subscribers
   where confirm_token_hash = lower(p_token_hash) for update;
  if v_id is null or v_status = 'unsubscribed' then return 'invalid'; end if;
  if v_status = 'pending' then
    update public.newsletter_subscribers
       set status = 'subscribed', confirmed_at = now(), confirm_token = null
     where id = v_id;
  end if;
  return 'confirmed';  -- idempotent: a second click on the same link gives the same answer
end;
$$;

create or replace function public.unsubscribe_newsletter(p_token_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_token_hash is null or lower(p_token_hash) !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;
  update public.newsletter_subscribers
     set status = 'unsubscribed',
         unsubscribed_at = case when status = 'unsubscribed' then coalesce(unsubscribed_at, now()) else now() end
   where unsubscribe_token_hash = lower(p_token_hash)
  returning id into v_id;
  if v_id is null then return 'invalid'; end if;
  return 'unsubscribed';
end;
$$;

revoke execute on function public.confirm_newsletter(text), public.unsubscribe_newsletter(text) from public;
grant execute on function public.confirm_newsletter(text), public.unsubscribe_newsletter(text) to anon, authenticated, service_role;
