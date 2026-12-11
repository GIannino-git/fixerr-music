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
