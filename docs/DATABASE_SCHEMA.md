# Database schema

Owner: database-architect. Source: `supabase/migrations/20261210000100…001200_*.sql` (forward-only).
70 tables, 3 compatibility views, all in `public`, RLS enabled on every table (the hardening migration fails if one is not).
The `private` schema holds trigger and internal functions. PostgREST does not expose it, and API roles can execute only two pure helpers in it.

## Conventions

- **Keys:** `uuid` primary keys (`gen_random_uuid()`). The exceptions are `roles.key`, `permissions.key`, `website_settings.key` and `feature_flags.key` (text), the identity columns on `audit_logs` and `analytics_events`, and composite PKs on join tables.
- **Timestamps:** every table has `created_at` and `updated_at timestamptz`. The `trg_set_updated_at` trigger maintains `updated_at` (`audit_logs` refuses all updates instead).
- **Money:** `bigint` minor units (cents) with a `char(3)` currency check. Catalogue prices are USD (`currency = 'USD'`). Orders, subscriptions and payments allow `USD` or `XCG`. `orders.exchange_rate` is a `numeric(12,6)` rate, not money. No float or real anywhere.
- **Emails:** stored lower-case, enforced by a CHECK.
- **File paths** (`file_path`, `media_path`) are object keys in private buckets, never URLs. CHECKs reject absolute paths and `..`.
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
| user_preferences | user_id PK, preferred_currency, email opt-ins, theme | Own | account |
| user_consents | user_id, consent_type, document_version, granted, ip_hash (append-only) | Own read and insert; Staff(users.manage) read | consent evidence |
| user_addresses | user_id, recipient, line1/2, city, country_code, is_default (one default per user) | Own; Staff(orders.manage / users.manage) read | account |
| account_status_history | user_id, from/to status, reason, changed_by (trigger-written) | Own read; Staff(users.view) | account |
| staff_invitations | email, role_key, invited_by, token_hash (sha256 hex; raw token never stored), expires_at ≤ 30 days, accepted_at/by, revoked_at | Staff(admins.manage) read; writes via functions | security log |
| audit_logs | bigint id, actor_id (no FK, survives deletion), action, entity, entity_id, details jsonb, ip_hash | read: Staff(security.view). Insert only via definer functions. UPDATE/DELETE/TRUNCATE refused by trigger, even for the owner | security log |

## Memberships (0300)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| membership_plans | key unique, tier free/vip/all_access, price_cents, interval, approved, active | Anon read active; Staff(memberships.manage) | reference |
| membership_benefits | plan_id, label, sort_order | Anon read (active plan); Staff(memberships.manage) | reference |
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
| media_assets | bucket, path unique, mime, size, rights_status, people-release flags | Anon: cleared public-media; Staff(media.manage). CHECK: a "cleared" asset that depicts people needs model and photographer releases | content |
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
| orders | number FX-YYMM-XXXXXXXX, user_id, contact and address, currency, rate, subtotal/discount/shipping/total USD + total in order currency (CHECKs), status, tracking, paid/cancelled/refunded/anonymised_at | Own read; Staff(orders.view) read; **all writes through functions** | financial |
| order_items | order_id, kind, product/variant/beat/licence refs, name snapshot, unit, qty, line (CHECK), digital, file_path | follows order | financial |
| order_status_transitions | (from, to, via payment/staff): explicit allowed transitions | Staff(orders.view) read | reference |
| payments | order_id/subscription_id, provider, **provider_event_id unique**, type, amount_cents, currency, result, raw | Own read (own orders); Staff(finance.view). Writes only via `set_order_payment_status` / `staff_set_order_status` (even service_role has no INSERT) | financial |
| refunds | order_id, payment_id, amount, reason, status, requested_by, approved_by | Own read; Staff(finance.view) read; Staff(finance.refund) insert and update | financial |
| shipments | order_id, carrier, tracking, status | Own read; Staff(orders.manage) write | financial |
| beat_purchases | order_item_id unique, beat, licence, is_exclusive, status, licensee, terms_snapshot. **Unique partial index: one pending/active exclusive per beat** | Own read; Staff(orders.view / music.manage) | financial and licence evidence |
| digital_downloads | order_item_id unique, user_id, file_path, max_downloads, count, expires_at, revoked_at | Own read; Staff(orders.view) | financial |
| *downloads* (view) | entitlement summary without file paths | security_invoker | — |

## Marketing (0900)

| Table | Key columns | Access | Retention |
| --- | --- | --- | --- |
| newsletter_subscribers | email unique, locale, status, confirm_token, confirmed_at | Staff(newsletter.manage); inserts SR | until unsubscribe |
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
| website_settings | key PK, value jsonb, **is_public generated from an allow-list**, updated_by | Anon reads public keys only; write permission per key (`website_setting_permission()`); `livePayments` and `paidMembership` need settings.manage | config |
| pages / page_sections | slug, published; sections jsonb | Anon read published; Staff(content.manage) | content |
| navigation_items | menu, parent_id, label, href | Anon read visible; Staff(content.manage) | content |
| translations | (key, locale) unique, reviewed | Anon read reviewed; Staff(translations.manage) | content |
| feature_flags | key PK, enabled | Anon read; Staff(modules.manage) | config |
| notifications | user_id, kind, title, read_at | Own read; Own update of read_at only; SR insert | 12 months |
| analytics_events | type (allow-list), path, data ≤ 4 KB, visitor_hash | Staff(analytics.view) read; SR insert | 25 months |
| rate_limits | key PK, window_start, hits | no policies; `rate_limit_hit()` (SR) | 24 hours |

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

## Seed

`supabase/seed.sql` holds **development placeholders only**: no people, accounts or real partners. **It must never run against staging or production.** `supabase db push` does not run seeds, and nobody may run the file by hand against a remote project. Roles and permissions are reference data in the 0200 migration, not in the seed.
