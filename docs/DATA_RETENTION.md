# Data retention

Status: **proposed**, pending owner and accountant/legal confirmation. The legal periods are not verified.

## 1. Retention by category

| Class | Tables | Retention | Then |
| --- | --- | --- | --- |
| Financial records | orders, order_items, payments, refunds, shipments, inventory_movements, quotations, beat_purchases, digital_downloads, subscriptions | **Legally required period: UNKNOWN for Curaçao.** Working assumption 10 years after the end of the financial year. **Needs accountant confirmation** (Curaçao bookkeeping and tax retention rules) | anonymised at account deletion, then deleted after the period |
| Licence evidence | beat_purchases.terms_snapshot, beat_licenses.terms | life of the licence + financial period | delete |
| Account data | profiles, user_preferences, user_addresses, user_roles, content_access, carts, notifications | while the account exists. Carts expire after 30 days; notifications are deleted after 12 months | deleted when the account is deleted |
| Consent evidence | user_consents | life of account + 3 years (ASSUMPTION: evidence for complaints) | delete |
| Bookings | bookings, booking_status_history, booking_notes, booking_availability | completed/cancelled/rejected: 2 years after the event date, unless invoiced (then financial class) | anonymise contact fields, then delete |
| Messages | contact_messages | 2 years after last status change | delete |
| Newsletter | newsletter_subscribers | until unsubscribe. Unconfirmed `pending` rows: 30 days | delete |
| Giveaways | giveaway_entries, giveaway_winners | entries: 6 months after the draw; winners: 2 years (prize evidence) | delete / anonymise |
| Analytics | analytics_events (hashed IP, consented only) | 25 months | delete |
| Rate limiting | rate_limits | 24 hours | delete |
| Security logs | audit_logs, giveaway_audit, account_status_history, staff_invitations | 2 years (ASSUMPTION); longer if part of an incident | purge (section 3) |
| Content and config | catalogue, pages, settings, translations | while in use | delete on request by the owner |
| Soft-deleted content | rows with `deleted_at` set in releases, tracks, videos, events, services, products, product_variants, sponsors, collaborations, exclusive_content, media_assets, pages, page_sections, membership_benefits, beat_prices, discount_codes, beats | **90 days** after `deleted_at` (plan §3 #2) | hard delete via `purge_soft_deleted()`. Rows with commercial history are kept (see section 3) |
| CMS revisions | content_revisions (pages, page_sections, navigation_items, CMS settings keys) | **last 50 revisions per item** (plan §3 #3) | pruned automatically by the revision trigger |
| Application errors | app_errors (redacted message, hashed user id) | **90 days** (plan §3 #5) | delete via `purge_expired_logs()` |
| Email delivery log | email_deliveries (masked address + sha256 hash, never the full address) | **12 months** (plan §3 #4) | delete via `purge_expired_logs()` |
| Membership requests | subscription_requests | while the account exists; approved requests follow the subscription (financial class) | deleted with the account (cascade) |
| Backups | pg_dump / Supabase backups | 35 daily + 12 monthly | rotate. Restores must re-apply later deletions |

## 2. Account deletion workflow

Requests come from a signed-in user or by email to management after identity verification. Every step is audited.

1. **Verify and record** the request (`write_audit_log_as`, action `account.deletion_requested`).
2. **Blockers:** open orders (awaiting payment or in fulfilment), open refunds or disputes, and active subscriptions are resolved or cancelled first. The last active super_admin cannot be deleted (trigger).
3. **Anonymise** with `select public.anonymise_user('<uuid>', 'user_request');` (service role). In one transaction it:
   - sets the profile to `deleted` and clears display_name and avatar;
   - **keeps financial records** (orders, items, payments, refunds) but replaces email, name, phone and shipping address with tombstones (`deleted+<id>@invalid.invalid`, "Deleted customer", "[removed]");
   - anonymises bookings, quotations, giveaway entries and contact messages matched by user id or email;
   - deletes the newsletter subscription;
   - writes an `account.anonymised` audit row with counts only.
4. **Delete personal data:** the server deletes the Supabase Auth user (`auth.admin.deleteUser`). The cascade removes the profile, roles, addresses, preferences, consents, carts, subscriptions, notifications, content access and download entitlements. Financial rows keep `user_id = null`.
5. **Storage:** delete any user-specific objects (none are expected today).
6. **Confirm** to the requester within the legal deadline (to be confirmed by counsel) and record completion.
7. **Backups:** keep a list of deleted user ids (no other PII) so that a restore can re-apply the deletions.

Test evidence: T220–T222 in `supabase/tests/rls_test.sql` (anonymisation keeps the financial row, scrubs PII and cascades the delete).

## 3. Purge jobs (to be scheduled; not yet automated)

Run as the table owner via a scheduled job (pg_cron or an external job), each logged to `audit_logs`:

```sql
delete from public.rate_limits where window_start < now() - interval '24 hours';
delete from public.analytics_events where created_at < now() - interval '25 months';
delete from public.newsletter_subscribers where status = 'pending' and created_at < now() - interval '30 days';
delete from public.carts where status <> 'converted' and expires_at < now();
-- audit log purge needs the explicit flag (the trigger refuses otherwise):
begin; set local fixerr.audit_purge = 'on';
delete from public.audit_logs where created_at < now() - interval '2 years';
commit;
```

Financial purges run only after the accountant confirms the period, and only with owner approval.

### Phase C purge functions (service role, called by the server cron)

These are SECURITY DEFINER functions executable **only by service_role**; each writes an `audit_logs` row with counts.

| Function | Removes | Notes |
| --- | --- | --- |
| `purge_expired_logs()` | `app_errors` older than 90 days, `email_deliveries` older than 12 months | the only way to delete from these logs (app_errors is append-only; service_role has no DELETE on either) |
| `purge_soft_deleted(p_older_than interval default '90 days')` | rows soft-deleted longer than the interval (minimum 1 day) | **kept:** products/variants/beats that appear in any order item, discount codes used by any order (financial history, and the stock ledger cascades from variants). Rows still referenced by a RESTRICT foreign key are skipped and counted. Returns `storage_objects` (bucket + path of purged media and thumbnails): the server must delete those files **through the Storage API**, because SQL must not delete storage files |
| revision pruning | `content_revisions` beyond the last 50 per item | automatic in the trigger; no job needed |
| `expire_unpaid_orders(p_days int default 7)` | not a purge: cancels unpaid **manual-provider** orders older than N days (stock and discount released) | returns order number, email (null if anonymised), name, user id and total so the server can notify the customer |

Soft-deleted files in the **public** `public-media` bucket stay reachable by direct URL until the purge removes the object. Delete the object immediately (not after 90 days) if the reason for deletion is legal (for example a withdrawn photo release).
