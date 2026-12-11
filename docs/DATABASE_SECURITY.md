# Database security model

## 1. Principles

- **Default deny.** RLS is enabled on all 70 tables, and migration 1200 fails if any table lacks it. A role sees a row only if a policy grants it.
- **Defence in depth.** Statement privileges are revoked as well as RLS (for example, anon has no privileges at all on orders, bookings and profiles). TRUNCATE, REFERENCES and TRIGGER are revoked from `anon` and `authenticated` on every table, because TRUNCATE bypasses RLS. Default privileges also revoke EXECUTE on new functions.
- **Permissions, not role names.** Every staff policy calls `public.has_permission('<perm>')`. The permission matrix is seeded verbatim from `docs/ROLE_PERMISSION_MATRIX.md` (migration 0200).
- **MFA and status are checked in the database.** `has_permission()` returns true only for an active profile (`status = 'active'`) holding a role with the permission, and only when the JWT carries `aal = 'aal2'`. Own-row policies also require `current_user_status() = 'active'`, so a suspended or deleted user loses access at the next request even with a valid JWT. Tests T133–T135 cover this.
- **No credentials in the schema.** Supabase Auth owns passwords and MFA factors. `staff_invitations` stores only a SHA-256 hash of the invite token.

## 2. Roles in the database

| DB role | Used by | Notes |
| --- | --- | --- |
| `anon` | visitors (PostgREST with the anon key) | published public rows only |
| `authenticated` | signed-in users and staff | own rows + `has_permission()` |
| `service_role` | server-only code (`src/lib/supabase/admin.ts`) | bypasses RLS but **not** privileges: it has no INSERT/UPDATE/DELETE on `payments` or `audit_logs`, and must use the definer functions |

## 3. RLS patterns

| Pattern | Policy shape | Tables |
| --- | --- | --- |
| Public content | `published` (+ `visibility = 'public' or has_tier(visibility)`) | releases, videos, playlists, events, artists, pages, collaborations (also `verified`), giveaways (approved, non-draft), products/variants/services/beat licences (`active`), beats (`status <> 'hidden'`), translations (`reviewed`), website_settings (`is_public`) |
| Child inherits parent | `exists (select 1 from parent where parent.id = fk)`; the sub-select runs under the caller's RLS | tracks, albums, track_credits, playlist_tracks, streaming_links, event_media, order_items, shipments, beat_prices, inventory, page_sections |
| Own rows | `user_id = auth.uid() and current_user_status() = 'active'` | profiles, user_* tables, bookings, quotations (non-draft), orders, payments, refunds, carts, subscriptions, beat_purchases, digital_downloads, notifications, giveaway_entries |
| Staff | `has_permission(p)` wrapped in `(select …)` so it is evaluated once per statement | every managed table |
| Definer-only | no write policy and privileges revoked | orders, order_items, payments, user_roles, audit_logs, rate_limits, booking_status_history, inventory_movements |
| Column-limited | column grants | profiles (display_name, avatar_url, locale), subscriptions (cancel_at_period_end), notifications (read_at) |

**Public form inserts** (bookings, contact_messages, newsletter_subscribers, giveaway_entries, analytics_events) have **no anon insert policy**. They are inserted by server actions with the service role after zod validation, the honeypot check and rate limiting (`src/app/actions/forms.ts`). That keeps spam control and validation in one audited path, and means the anon key cannot bypass the server action.

## 4. SECURITY DEFINER functions

All definer functions use `set search_path = ''` and schema-qualified names. Migration 1200 fails if a definer function lacks this. Each function checks permissions explicitly.

| Function | Check performed inside |
| --- | --- |
| has_permission, is_staff, has_tier, current_user_status, my_permissions, my_roles | read-only lookups for the caller |
| assign_role / revoke_role | `admins.manage`; no self-change; hierarchy (super_admin: any staff role; admin: content/booking/store only); `vip_member` is never assignable; audit row in the same transaction |
| set_account_status | `users.manage`; staff targets need `admins.manage` and a role the caller can manage; no self-change; history + audit |
| create_staff_invitation / accept / revoke | same hierarchy as assign_role; acceptance needs the matching verified email, aal2, an unexpired single-use token and an active inviter; audited |
| provision_super_admin | EXECUTE granted to `service_role` only; refuses if an active super_admin exists unless `p_force`; requires a verified email; audited |
| write_audit_log | actor forced to `auth.uid()` |
| write_audit_log_as | `service_role` only (server passes the verified actor and IP hash) |
| create_order | `service_role` only; reprices everything (section 6) |
| set_order_payment_status | `service_role` only; idempotent (section 6) |
| staff_set_order_status | `orders.manage`; refunds need `finance.refund`; staff "paid" only for the `manual` provider |
| admin_dashboard_stats | `analytics.view`; revenue fields are null without `finance.view` |
| anonymise_user, register_download, rate_limit_hit | `service_role` only |
| exclusive_content_teasers | returns only id, title, kind, tier, summary and date of published rows (never body or media_path) |

The `private` schema is not exposed by PostgREST. API roles have USAGE on it, because CHECK constraints and invoker triggers call two pure helpers there, but EXECUTE is revoked on every private function except those two.

## 5. Integrity triggers

- **Last super_admin.** Before delete/update on `user_roles` and before status change or delete on `profiles` (including the cascade from deleting an auth user), the trigger refuses if no other active super_admin would remain. It takes an advisory lock so two concurrent removals cannot both pass (tests T140–T143).
- **Sign-up.** `on_auth_user_created` creates the profile, preferences and the `registered_user` role. Roles in `raw_user_meta_data` are ignored (T01).
- **Profile guard.** API roles cannot change status, email or deleted_at.
- **Booking workflow.** `trg_bookings_transition` enforces the allowed transitions (`booking_transition_allowed()`), and `trg_bookings_history` writes every change to `booking_status_history`.
- **Audit immutability.** UPDATE, DELETE and TRUNCATE on `audit_logs` raise an error even for the table owner. The only exception is a deliberate retention purge with `fixerr.audit_purge = on`, run as the owner.
- **Placeholder guard.** Rows marked `is_placeholder` cannot become published, active or available outside the dev seed.
- **Giveaways.** Rule approval needs `settings.manage` and must name the acting user. A CHECK prevents publishing without approval.
- **Website settings.** Write permission depends on the key. Toggling `livePayments` or `paidMembership` needs `settings.manage`. Anon readability comes from a generated allow-list, so a new key is private by default.
- **Beats.** A beat cannot be put back on sale while an exclusive purchase is pending or active.

## 6. Commerce integrity (SEC-04, SEC-05, SEC-08)

- **Repricing.** `create_order` ignores client prices: it reloads every variant, beat and licence price, shipping (`website_settings.shipping`) and the XCG rate (`website_settings.currency`, default 1.79), and recomputes the discount. **Any** difference from the client's unit prices or totals raises `price_mismatch` (T173–T175, T186).
- **Stock.** Quantities are aggregated per variant, rows are processed in id order (no deadlocks), and stock is decremented with `UPDATE … WHERE quantity >= qty`. If any row is not updated the whole order fails (T176–T178), and a two-session race leaves exactly one winner (`supabase/tests/concurrency_test.sh`). Every stock change writes an `inventory_movements` row via trigger.
- **Exclusive beats.** The beat row is locked with `FOR UPDATE`. The order is refused if an exclusive purchase is pending or active, and the unique partial index `beat_purchases_one_exclusive` is the last line of defence (T180–T182, concurrency test).
- **Discounts.** The code row is locked and validated (window, minimum, per-customer limit), then incremented with `UPDATE … WHERE redemptions < max_redemptions` (T184–T185). Cancellation gives the redemption back.
- **Payments.** `set_order_payment_status` inserts the event (`provider_event_id` UNIQUE, `ON CONFLICT DO NOTHING`) and applies the status in **one transaction**. A duplicate event returns `duplicate` with no side effects (T193–T195). The amount and currency must equal the order total for paid, failed and refunded events (T190, T201, T205). Transitions come from the `order_status_transitions` table: cancelled→paid and refunded→paid are impossible (T200, T203). Business rejections are stored with a `result` code. Unexpected errors roll back both the event and the status.

## 7. Storage

| Bucket | Public | Size limit | MIME allow-list | Policies |
| --- | --- | --- | --- | --- |
| public-media | yes | 20 MiB | jpeg, png, webp, avif, gif, mp3, mp4 | read all; write/delete `media.manage` |
| member-media | no | 50 MiB | jpeg, png, webp, mp3, m4a, mp4, pdf | staff `memberships.manage` only; members get 300 s signed URLs after the server checks entitlement |
| downloads | no | 50 MiB | mp3, wav, flac, zip, pdf | staff `music.manage` / `store.manage`; buyers get 60 s signed URLs after the ownership + paid check |
| private-uploads | no | 20 MiB | jpeg, png, webp, pdf | any active aal2 staff (`is_staff()`); delete needs `media.manage` |

Clients have no SELECT policy on member-media or downloads objects (T23), so knowing a path is useless without a server-issued signed URL. The local project-wide limit is 50 MiB: raise it together with the bucket limits if larger WAV or video deliverables are needed.

## 8. Threats addressed

| Threat | Control |
| --- | --- |
| Privilege escalation via sign-up metadata | trigger ignores metadata roles (T01c) |
| Self-promotion / admin creating super_admins | assign_role hierarchy + no self-change (T40–T42, T121–T125, T144) |
| Lockout by removing the last super_admin | trigger + advisory lock (T140–T143) |
| Stolen password without MFA | aal2 required in `has_permission()` (T70–T71) |
| Suspended user keeps a valid JWT | status checked in every own-row policy and in has_permission (T133–T135) |
| IDOR on orders, bookings, addresses, quotations | own-row RLS (T31–T36, T56–T57) |
| Price tampering / overselling / double-selling exclusives | create_order (section 6) |
| Replayed or forged payment webhooks | unique event id, amount check, transition table, service-role-only (T47, T190–T205) |
| Audit tampering | insert-only via definer functions, trigger refuses update/delete (T44–T45, T129–T130, T223) |
| Paid content leakage | tier RLS, teaser-only index, private buckets (T18–T19, T49–T50, T60–T61) |
| Discount enumeration | no anon access to discount_codes (T27) |
| Publishing unverified content | placeholder guard, `collaborations` published⇒verified, media people-release CHECK (T79) |
| Mass assignment through PostgREST | column grants + guard triggers (T38, T65) |

## 9. Verification

```bash
SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io SUPABASE_TELEMETRY_DISABLED=1 npx supabase db reset
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
supabase/tests/concurrency_test.sh   # commits test rows: run db reset afterwards
```
