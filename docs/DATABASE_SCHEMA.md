# Database schema

Owner: database-architect. Source: `supabase/migrations/20261210000100…20261212000800_*.sql` (forward-only).
74 tables, 3 compatibility views, all in `public`, RLS enabled on every table (the hardening migration fails if one is not).
The `private` schema holds trigger and internal functions. PostgREST does not expose it, and API roles can execute only two pure helpers in it.

## Conventions

- **Keys:** `uuid` primary keys (`gen_random_uuid()`). The exceptions are `roles.key`, `permissions.key`, `website_settings.key` and `feature_flags.key` (text), the identity columns on `audit_logs` and `analytics_events`, and composite PKs on join tables.
- **Timestamps:** every table has `created_at` and `updated_at timestamptz`. The `trg_set_updated_at` trigger maintains `updated_at` (`audit_logs` refuses all updates instead).
- **Money:** `bigint` minor units (cents) with a `char(3)` currency check. Catalogue prices are USD (`currency = 'USD'`). Orders, subscriptions and payments allow `USD` or `XCG`. `orders.exchange_rate` is a `numeric(12,6)` rate, not money. No float or real anywhere.
- **Emails:** stored lower-case, enforced by a CHECK.
- **File paths** (`file_path`, `media_path`) are object keys in private buckets, never URLs. CHECKs reject absolute paths and `..`.
- **Soft delete (Phase C):** 17 content and catalogue tables have `deleted_at timestamptz`. Public and member read policies require `deleted_at is null`; staff still see deleted rows. Slugs are unique only among live rows (partial unique indexes); SKUs and discount codes stay globally unique. `purge_soft_deleted()` hard-deletes after 90 days.
- **Append-only tables** (`audit_logs`, `app_errors`, `content_revisions`) have `created_at` only or refuse updates; they have no `updated_at` trigger.
- **Placeholders:** `is_placeholder = true` rows cannot *become* published, active or available unless the session sets `fixerr.allow_placeholder_publish = on`, which only the dev seed does.
- **Retention:** each section below gives a retention class. The periods are defined in [DATA_RETENTION.md](DATA_RETENTION.md).

Access shorthand: **Anon** = anonymous, **Own** = the signed-in owner (active profile only), **Staff(p)** = `has_permission(p)` (active profile + role + aal2), **SR** = service role or definer function only.

## Auth and users (0200)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| roles | key PK, name, is_staff, assignable, rank | read: authenticated | reference |
| permissions | key PK, description, is_staff | read: authenticated | reference |
| role_permissions | (role_key, permission_key) PK | read: authenticated; write: Staff(roles.manage), audited | reference |
| profiles | id = auth.users.id, email, display_name, avatar_url, locale, status active/suspended/deleted, deleted_at. **No role column, no credentials** | Own read and update of display_name/avatar_url/locale only (column grant + trigger); Staff(users.view) read; Staff(users.manage) update; status via `set_account_status()` | account |
| user_roles | (user_id, role_key) PK, granted_by, granted_at | Own read; Staff(users.view / admins.manage) read; writes only via definer functions | account |
| user_preferences | user_id PK, preferred_currency, email opt-ins (order, booking, marketing, **membership_updates**), theme | Own (read + update) | account |
| user_consents | user_id, consent_type, document_version, granted, ip_hash (append-only) | Own read and insert; Staff(users.manage) read | consent evidence |
| user_addresses | user_id, recipient, line1/2, city, country_code, is_default (one default per user) | Own; Staff(orders.manage / users.manage) read | account |
| account_status_history | user_id, from/to status, reason, changed_by (trigger-written) | Own read; Staff(users.view) | account |
| staff_invitations | email, role_key, invited_by, token_hash (sha256 hex; raw token never stored), expires_at ≤ 30 days, accepted_at/by, revoked_at | Staff(admins.manage) read; writes via functions | security log |
| audit_logs | bigint id, actor_id (no FK, survives deletion), action, entity, entity_id, details jsonb, ip_hash | read: Staff(security.view). Insert only via definer functions. UPDATE/DELETE/TRUNCATE refused by trigger, even for the owner | security log |

## Memberships (0300)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| membership_plans | key unique, tier free/vip/all_access, price_cents, interval, approved, active | Anon read active; Staff(memberships.manage) | reference |
| membership_benefits | plan_id, label, sort_order, deleted_at | Anon read (active plan, not deleted); Staff(memberships.manage) | reference |
| subscriptions | user_id, plan_id, tier (copied from plan by trigger), status, period, cancel_at_period_end, provider ref | Own read; Own update of **cancel_at_period_end only**; Staff(memberships.manage / finance.view) read; SR write | financial |
| exclusive_content | title, kind, required_tier, summary, body, media_path, published | Members per `has_tier()` or `content_access`; Staff(memberships.manage) | content |
| content_access | content_id, user_id, expires_at (explicit grants) | Own read; Staff(memberships.manage) | account |
| *memberships* (view) | id = plan key, tier, name, price_usd_cents, interval, benefits[] (read-only), approved, sort_order | security_invoker over membership_plans | — |
| *exclusive_content_index* (view) | id, title, kind, required_tier, summary, published_at | teasers only, via `exclusive_content_teasers()` | — |

## Music and media (0400)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| artists | slug, name, bio, is_primary (max one), verified, published | Anon read published; Staff(music.manage) | content |
| releases | slug, title, type, artist_id, artist (display), featuring[], producers[], release_date, streaming_links jsonb (legacy), visibility, published | Anon: published AND public; members per tier; Staff(music.manage) | content |
| albums | release_id unique, upc, label, total_discs | follows parent release | content |
| tracks | release_id, title, track_number, disc_number, duration_sec, isrc, preview_url, file_path | follows parent release; Staff(music.manage) | content |
| track_credits | track_id, artist_id, credit_name, role | follows track | content |
| playlists / playlist_tracks | editorial playlists, position unique per playlist | published + tier | content |
| videos | slug, category, youtube_id / video_url, published_at, visibility | published + tier; Staff(videos.manage) | content |
| media_assets | bucket, path unique, mime, size, width, height, title, tags[], thumbnail_path, checksum_sha256, replaced_at, deleted_at, rights_status, people-release flags, **search** (generated tsvector over title, alt, credit, tags; GIN; `simple` config) | Anon: cleared public-media, not deleted; Staff(media.manage). CHECK: a "cleared" asset that depicts people needs model and photographer releases | content |
| streaming_links | exactly one of release/track/artist, platform, https url | follows parent | content |

## Events and bookings (0500)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| events | slug, starts_at/ends_at (ends ≥ starts), venue, status, gallery[], published | Anon read published; Staff(events.manage) | content |
| event_media | event_id, media_asset_id or url | follows event | content |
| services | slug, price_usd_cents (null = on request), bookable, active | Anon read active; Staff(content.manage) | content |
| bookings | user_id (nullable), status (8 keys from `src/lib/booking.ts`), contact fields, event fields, quoted/deposit cents, assigned_to, source_ip_hash | Own read; Staff(bookings.manage) read and update. **Insert: SR only** (server action after zod + rate limit). Transition trigger + history | booking (PII) |
| booking_status_history | booking_id, from/to, changed_by (trigger-written) | Own read; Staff(bookings.manage) | booking |
| booking_notes | booking_id, author_id = caller, note | Staff(bookings.manage) read and insert; never visible to customers | booking |
| booking_availability | date unique, status, booking/event link, internal_note | Staff(bookings.manage) | operational |
| quotations | number Q-…, booking_id, user_id, status, line_items, subtotal/discount/tax/total/deposit cents (total CHECK) | Own read **when status ≠ draft**; Staff(quotations.manage) | financial |

## E-commerce and beats (0600–0800)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| product_categories | slug unique (FK target of products.category) | Anon read active; Staff(store.manage) | reference |
| products | slug, category, price_usd_cents, digital, file_path, active | Anon read active; Staff(store.manage) | content |
| product_variants | product_id, name, sku unique, price override | Anon read active; Staff(store.manage) | content |
| inventory | variant_id unique, quantity ≥ 0, low_stock_threshold | Anon read (stock display); Staff(store.manage) | operational |
| inventory_movements | variant_id, delta, quantity_after, reason, order_id, created_by (trigger-written ledger) | Staff(store.manage / finance.view) read | financial |
| beat_licenses | key, is_exclusive (= key 'exclusive'), terms, active | Anon read active; Staff(music.manage) | content |
| beats | slug, bpm, file_path, status available/hidden/sold_exclusive | Anon read status ≠ hidden; Staff(music.manage). A trigger blocks re-listing while an exclusive is pending or active | content |
| beat_prices | (beat_id, license_id) unique, price_usd_cents | follows beat and licence | content |
| discount_codes | code (UPPER), percent/fixed, window, min subtotal, max_redemptions, per_customer_limit, redemptions ≤ max | Staff(store.manage) only (no anon enumeration) | financial |
| carts / cart_items | one active cart per user; product or beat lines | Own | 30 days |
| orders | number FX-YYMM-XXXXXXXX, client_request_id (unique where not null), user_id, contact and address, currency, rate, subtotal/discount/shipping/total USD + total in order currency (CHECKs), status, tracking, paid/cancelled/refunded/anonymised_at | Own read; Staff(orders.view) read; **all writes through functions** | financial |
| order_items | order_id, kind, product/variant/beat/licence refs, name snapshot, unit, qty, line (CHECK), digital, file_path | follows order | financial |
| order_status_transitions | (from, to, via payment/staff): explicit allowed transitions | Staff(orders.view) read | reference |
| payments | order_id/subscription_id, provider, **unique (provider, provider_event_id)**, type, amount_cents, currency, result, raw | Own read (own orders); Staff(finance.view). Writes only via `set_order_payment_status` / `staff_set_order_status` (even service_role has no INSERT) | financial |
| refunds | order_id, payment_id, amount, reason, status, requested_by, approved_by | Own read; Staff(finance.view) read; Staff(finance.refund) insert and update | financial |
| shipments | order_id, carrier, tracking, status | Own read; Staff(orders.manage) write | financial |
| beat_purchases | order_item_id unique, beat, licence, is_exclusive, status, licensee, terms_snapshot. **Unique partial index: one pending/active exclusive per beat** | Own read; Staff(orders.view / music.manage) | financial and licence evidence |
| digital_downloads | order_item_id unique, user_id, file_path, max_downloads, count, expires_at, revoked_at | Own read; Staff(orders.view) | financial |
| *downloads* (view) | entitlement summary without file paths | security_invoker | — |

## Marketing (0900)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| newsletter_subscribers | email unique, locale, status, confirm_token (legacy, nullable), confirm_token_hash, unsubscribe_token_hash (sha256 hex, unique), confirmed_at, unsubscribed_at | Staff(newsletter.manage); inserts SR; confirm/unsubscribe via anon RPCs | until unsubscribe |
| contact_messages | kind, name, email, subject, message, status, source_ip_hash | Staff(messages.manage) read and update; quotations.manage read; inserts SR | messages |
| sponsors | contract dates, internal notes, verified | Staff(messages.manage) only | contracts |
| collaborations | kind, verified, published (CHECK: published ⇒ verified) | Anon read published and verified; Staff(messages.manage) | content |
| giveaways | slug, prize, window, eligibility, status, rules_approved_at/by (CHECK: not draft ⇒ approved) | Anon read approved non-draft; Staff(giveaways.manage); approval needs settings.manage (trigger) | giveaway |
| giveaway_entries | unique (giveaway_id, email_normalized), disqualified, is_winner | Own read; Staff(giveaways.manage) read and update; inserts SR | giveaway |
| giveaway_winners | entry_id unique (mirrors is_winner by trigger) | Staff(giveaways.manage) | giveaway |
| giveaway_audit | giveaway_id, actor_id = caller, action, details (no update/delete) | Staff(giveaways.manage / security.view) | security log |

## Website administration (1000)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| website_settings | key PK, value jsonb, **is_public generated from `website_setting_is_public(key)`**, updated_by. Public keys since Phase C also include maintenance, announcements, footer, branding, locale, privacy (`general` is staff-only) | Anon reads public keys only; write permission per key (`website_setting_permission()`); `livePayments` and `paidMembership` need settings.manage | config |
| pages | slug (unique among live rows), title, locale, seo, **status draft/published**, published (legacy, = status), publish_at (embargo), published_at, **published_snapshot**, published_by, deleted_at | **No anon/customer row access**: visitors use `published_page()` / `published_pages()`; Staff(content.manage); publish columns only via `publish_page()` / `unpublish_page()` | content |
| page_sections | page_id, kind (`^[a-z_]{2,40}$`, so `faq` is allowed), content jsonb, sort_order, visible, deleted_at | Staff(content.manage) only; visitors get sections inside the page snapshot | content |
| navigation_items | menu, parent_id, label, href | Anon read visible; Staff(content.manage) | content |
| translations | (key, locale) unique, reviewed | Anon read reviewed; Staff(translations.manage) | content |
| feature_flags | key PK, enabled | Anon read; Staff(modules.manage) | config |
| notifications | user_id, kind, title, read_at | Own read; Own update of read_at only; SR insert | 12 months |
| analytics_events | type (allow-list), path, data ≤ 4 KB, visitor_hash | Staff(analytics.view) read; SR insert | 25 months |
| rate_limits | key PK, window_start, hits | no policies; `rate_limit_hit()` (SR) | 24 hours |

## Phase C tables (20261212000100–000600)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| email_deliveries | template, to_hash (sha256 of lower-cased address), to_masked, subject, provider, provider_message_id, status queued/sent/failed/bounced/suppressed, attempts, last_error_code, next_attempt_at, related_entity/related_id, idempotency_key unique. Index (status, next_attempt_at) | Staff(security.view) read; SR insert/update; no delete except `purge_expired_logs()` | 12 months |
| app_errors | bigint id, created_at, level, scope, code, message (redacted by the app), request_id, path, user_id_hash, digest | Staff(security.view) read; SR insert only; append-only (trigger) | 90 days |
| content_revisions | entity (pages/page_sections/navigation_items/website_settings), entity_id (text), version, snapshot jsonb, created_by, note; unique (entity, entity_id, version) | read: permission of the item (`content_revision_permission()`); written only by AFTER triggers; no update/delete | last 50 per item |
| subscription_requests | user_id, plan_id, status pending/approved/rejected, staff_note, decided_by/at, subscription_id; one pending per user + plan | Own read; Staff(memberships.manage / finance.view) read; Staff(memberships.manage) may reject; insert via `request_subscription()`, approval via `activate_subscription_manual()` | account / financial |

## Functions (public API surface)

| Function | Caller | Purpose |
| --- | --- | --- |
| has_permission(text), is_staff(), has_tier(text), current_user_status(), is_active_user(), my_permissions(), my_roles() | any | RLS helpers. Staff permissions require aal2 and an active profile |
| assign_role(p_user_id, p_role_key), revoke_role(…) | authenticated + admins.manage | hierarchy, no self-change, audited |
| set_account_status(p_user_id, p_status, p_reason) | users.manage (+ admins.manage for staff targets) | history + audit + last-super-admin guard |
| create_staff_invitation / accept_staff_invitation / revoke_staff_invitation | admins.manage / invitee at aal2 | invitation flow |
| provision_super_admin(p_email, p_force) | **service_role only** | first super_admin (CLI) |
| write_audit_log(action, entity, entity_id, meta) | authenticated, service_role | actor = auth.uid() |
| write_audit_log_as(actor, action, entity, entity_id, meta, ip_hash) | **service_role only** | server-side audit with verified actor |
| create_order(p_order jsonb) | **service_role only** | atomic checkout |
| set_order_payment_status(number, status, provider, event_id, amount, currency, raw) | **service_role only** | webhook: event + status in one transaction |
| staff_set_order_status(number, status, tracking) | orders.manage (refund: + finance.refund) | fulfilment |
| register_download(item_id, user_id) | **service_role only** | download counting, returns the path |
| rate_limit_hit(key, limit, window_seconds) | **service_role only** | fixed-window limiter, true = allowed |
| admin_dashboard_stats() | analytics.view | revenue figures are null without finance.view |
| anonymise_user(user_id, reason) | **service_role only** | step 1 of account deletion |
| create_order(p_order jsonb, p_client_request_id uuid default null) | **service_role only** | replaces create_order(jsonb); same call with only p_order still works; a repeated request id returns the existing order with `replayed: true` |
| expire_unpaid_orders(p_days int default 7) → table(order_number, email, customer_name, user_id, total_cents, currency) | **service_role only** | cancels unpaid manual-provider orders, releases stock and discount |
| purge_soft_deleted(p_older_than interval default '90 days') → jsonb | **service_role only** | wrapper over `private.purge_soft_deleted`; returns storage objects to delete |
| purge_expired_logs() → jsonb | **service_role only** | app_errors 90 days, email_deliveries 12 months |
| publish_page(p_id uuid, p_publish_at timestamptz default null) / unpublish_page(p_id uuid) → jsonb | content.manage | freeze / withdraw the visitor snapshot; audited |
| published_page(p_slug text, p_locale text default 'en') → jsonb, published_pages() → table(slug, locale, title, published_at) | anon, authenticated | visitor read path |
| restore_revision(p_entity text, p_entity_id text, p_version int) → jsonb | item permission | restores as a new revision; audited |
| website_setting_is_public(key), content_revision_permission(entity, entity_id) | helpers | allow-list and revision permission |
| confirm_newsletter(p_token_hash text) → text, unsubscribe_newsletter(p_token_hash text) → text | anon | `confirmed` / `unsubscribed` / `invalid` |
| system_health() → jsonb | security.view | db size, 10 largest tables, bucket bytes, email queue, last payment event, app errors 24 h |
| my_sessions() → table(id, created_at, updated_at, refreshed_at, user_agent, ip, aal, is_current), revoke_my_session(p_session_id uuid) → boolean | authenticated (own rows) | see DATABASE_SECURITY.md §10 |
| draw_giveaway_winner(p_giveaway_id uuid, p_n int default 1) → table(entry_id, name, email, country) | giveaways.manage | random draw after the entry window; audited |
| staff_reset_mfa(p_target uuid) → jsonb | super_admin (admins.manage + role), aal2 | deletes factors and sessions; never yourself; audited |
| request_subscription(p_plan uuid) → uuid | signed-in active user | idempotent pending request |
| activate_subscription_manual(p_user uuid, p_plan uuid, p_period_months int, p_reference text) → jsonb | memberships.manage **and** finance.view | create or extend; records a `manual.received` payment; audited |

## Seed

`supabase/seed.sql` holds **development placeholders only**: no people, accounts or real partners. **It must never run against staging or production.** `supabase db push` does not run seeds, and nobody may run the file by hand against a remote project. Roles and permissions are reference data in the 0200 migration, not in the seed.
