# Rollback: undoing a bad release

Pick the **smallest** action that stops the harm. Work down the list. Labels: see [README.md](README.md).
For security incidents, follow [../INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) first.

| Problem | First action | Section |
| --- | --- | --- |
| A new feature misbehaves, the rest of the site is fine | Switch the feature flag off | §1 |
| The whole release is broken (errors, blank pages) | Vercel instant rollback | §2 |
| Something must not be used at all for a while | Maintenance mode | §3 |
| A database migration was wrong, but no data was lost | Forward-fix migration | §4 |
| Data was lost or corrupted | Restore from backup | §5 |

Every rollback is written in the operations log: time, who, what, why, and the follow-up.

## 1. Feature-flag kill switches

Commercial modules sit behind flags in the `website_settings` row `features`. Defaults are in
`src/config/site.ts` (VERIFIED). Staff with `settings.manage` change them in **Admin → Settings**. No
deployment is needed, and the change applies once the settings cache refreshes.

| Flag | Turning it off stops | Default |
| --- | --- | --- |
| `livePayments` | Any online payment provider; only manual bank transfer or pickup remains | **off** (owner approval to turn on) |
| `paidMembership` | Paid membership sign-ups | **off** (owner approval to turn on) |
| `shop` | Store pages, cart and checkout | on |
| `beats` | Beat store and licences | on |
| `booking` | Booking request form | on |
| `studio` | Studio session requests | on |
| `membership` | Membership pages | on |
| `exclusive` | Exclusive / members-only content | on |
| `giveaways` | Giveaway entries | on |
| `collaborations` | Collaboration requests | on |
| `music`, `videos`, `events`, `pressKit` | Those public sections | on |

- Known risk (Phase 1 finding 7, `docs/IMPLEMENTATION_PLAN.md`): if reading the settings fails, older
  code switched **every** module on. WP2 is fixing this. Until the fix is verified, do not rely on a flag
  as the only protection against something dangerous. Use maintenance mode or a rollback as well.
- Payments: also make sure `PAYMENT_PROVIDER=manual` in Vercel. Changing it needs a redeploy.

## 2. Vercel instant rollback (application code)

Vercel → Project → **Deployments** → pick the last good production deployment → **Instant Rollback**
(or "Promote to Production"). This swaps the live site back within seconds, without a rebuild. See
[Instant rollback](https://vercel.com/docs/instant-rollback).

UNKNOWN (from Vercel docs before this session; check the page):
- after a rollback, Vercel stops automatically promoting new `main` deployments until you undo the
  rollback or promote one by hand;
- the Hobby plan can only go back to the immediately previous deployment, while Pro can choose any
  earlier one;
- a rolled-back deployment keeps the environment variables it was built with.

**Watch the database.** A rollback changes the code, **not** the database. If the bad release included
a migration, the older code must still work with the newer schema. That is why migrations follow
**expand, then contract**: add first, remove only in a later release
([../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) §5). If the old code cannot run on
the new schema, use §3 and §4 instead.

After a rollback:
1. Check `/api/health` and `/api/health?deep=1` ([MONITORING.md](MONITORING.md)).
2. Open an issue and fix forward on a branch, through the normal [RELEASE_PROCESS.md](RELEASE_PROCESS.md).
3. Undo the rollback state when the fix is promoted.

## 3. Maintenance mode

A `maintenance` setting exists in the database (VERIFIED:
`supabase/migrations/20261212000300_cms_publish_revisions.sql`, uncommitted WP1 work). The page and gate
are **coming** (WP2/WP4; `docs/IMPLEMENTATION_PLAN.md` default #11). When they ship:

- staff with `settings.manage` switch it on in Admin → Settings;
- visitors see a maintenance page, while staff and webhooks bypass it, and so does `/api/health`, which
  is outside the proxy (VERIFIED, `src/proxy.ts` matcher);
- use it while restoring data (§5), so that no new orders are written into a database that is about
  to be replaced.

Until it ships, the fallback is an instant rollback to a known-good deployment, plus switching off
`shop`, `booking` and the other writing modules (§1).

## 4. Forward-fix migrations (schema mistakes, no data loss)

Migrations only go forward; there are no "down" files. To undo a schema change:

1. Write a new corrective migration (for example `…_revert_<name>.sql`) that restores the previous
   definition.
2. It goes through the same path as any change: pull request → CI (DB reset, RLS tests, integration
   tests) → review → **owner approval** → **fresh backup** → `npx supabase db push --remote`.
   See [SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §5.
3. Never edit or delete a migration file that has already run in production.

## 5. Restore from backup (data loss or corruption)

Full procedure: [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) §5. In short:

1. Stop writes: maintenance mode (§3), or switch off the writing modules (§1).
2. Get **owner approval**. A restore can lose recent orders.
3. Restore with PITR to just before the incident, if PITR is bought. Otherwise `pg_restore` the latest
   good dump **into a new project** and switch over. Never test a restore on top of production.
4. Re-enter legitimate orders and payments made after the backup point, using `audit_logs` and bank records.
5. Re-run deletion and anonymisation requests made since the backup.
6. Storage files are not in database backups: restore them from their own copy.
7. Lift maintenance mode, then check health and a test order.

## 6. Rolling back go-live (indexing)

To take the site back out of search results: unset `ALLOW_INDEXING` and redeploy. The robots meta tag
and `robots.txt` switch together (VERIFIED: [../SEO.md](../SEO.md) §5).
