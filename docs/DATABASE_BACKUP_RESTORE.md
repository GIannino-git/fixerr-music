# Database backup and restore

The facts about Supabase plans below come from vendor documentation, not from tests. Confirm them on the plan actually purchased before relying on them.

## 1. What protects the data

| Layer | What it gives | Status |
| --- | --- | --- |
| Supabase daily backups | Supabase-managed daily snapshots on paid plans. The retention window depends on the plan; the vendor documents about 7 days on Pro | VENDOR CLAIM: confirm on the dashboard (Database → Backups) |
| Point-in-time recovery (PITR) | paid add-on; restore to any second within the retention window. Recommended once live payments or paid memberships are enabled | owner decision (cost) |
| Our own logical backup (`pg_dump`) | an off-platform copy that we control, kept encrypted | required, see section 2 |
| Storage buckets | **not** included in database backups. Back up `downloads`, `member-media` and `private-uploads` separately (S3-compatible API or `supabase storage` CLI) | required |

## 2. Logical backup procedure (`pg_dump`)

Run from a trusted admin workstation or CI runner. The connection string comes from an environment variable (`SUPABASE_DB_URL`), never from a file in the repo. Never paste it into tickets, chat or logs.

```bash
# schema + data, custom format, compressed
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges \
  --schema=public --schema=private --schema=auth --schema=storage \
  --file="fixerr-$(date -u +%Y%m%dT%H%MZ).dump"
# encrypt before it leaves the machine (age/gpg), then upload to the agreed off-site location
age -r "$BACKUP_RECIPIENT_PUBKEY" -o fixerr-….dump.age fixerr-….dump && shred -u fixerr-….dump
```

- **Frequency:** daily (automated), plus before every production migration (section 4).
- **Retention:** 35 daily copies and 12 monthly copies. Delete them according to [DATA_RETENTION.md](DATA_RETENTION.md): backups must not keep personal data longer than the retention policy allows. Restored copies must re-apply any deletions done since the backup (see section 5).
- **Access:** only the super_admin and the IT operator hold the decryption key. Backups contain personal and financial data.

## 3. Restore drill (quarterly, and after major schema changes)

1. Start a **local or staging** stack. Never restore over production as a test.
2. `pg_restore --no-owner --no-privileges --dbname "$STAGING_DB_URL" fixerr-….dump` (or Supabase "restore to new project" where available).
3. Run the checks:
   - `psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql` (exit 0; it rolls back)
   - row counts of orders, payments, bookings and profiles against the source snapshot
   - `select count(*) from public.audit_logs` increases monotonically between drills
4. Record the date, dump file name, duration (RTO), data age (RPO), the person who ran it and the result in the operations log.

Targets (proposed, owner to confirm): **RPO** 24 hours without PITR (minutes with PITR); **RTO** 4 hours.

## 4. Production migration rule (approval + backup first)

**Prerequisite:** the migration was reviewed (senior-code-reviewer or lead), applied with `npx supabase db reset` locally, and `supabase/tests/rls_test.sql` and `supabase/tests/phase_c_test.sql` passed. Real output is attached to the change record.

> **Warning (Supabase CLI 3.x):** `supabase db push` targets the **local** database unless `--remote` is passed. CLI 3.6.0 help says: "Local by default. Pass --remote for the linked project." A push without `--remote` does not change production, but it can look as if it succeeded.

Then, in this order, with no step skipped:

1. **Back up first.** Take a fresh backup immediately before: `pg_dump` as in section 2, plus a confirmed Supabase backup or PITR timestamp. Write down the backup ID.
2. **Dry run.** Run `npx supabase db push --remote --dry-run` and review the output. Only the expected migration files may be listed, and the seed is never part of a push.
3. **Owner approval.** Get **written owner approval** for that specific migration list and time window, with the dry-run output attached.
4. **Apply.** The designated operator runs `npx supabase db push --remote`.

Afterwards, run the post-checks: the smoke queries, `select count(*) from pg_policies` against the expected count, and a green app health endpoint.

## 5. Rollback approach (forward-only migrations)

Migrations are forward-only, and there are no down files. To undo a change:

- **Schema-only mistake (no data loss):** write a new *corrective* migration (for example `…_revert_x.sql`) that restores the previous definition, then apply it through the same approval rule. This is the default.
- **Destructive change or data corruption:** stop writes (maintenance mode via the `features` flags), restore with PITR to just before the migration timestamp, or `pg_restore` the pre-migration dump into a new project and switch over. Then re-apply legitimate writes made after that point, using `audit_logs` and the payment provider's records as the source. After any restore, **re-run pending deletion/anonymisation requests** made since the backup was taken.
- **Expand/contract design** keeps rollback cheap. Add new columns or tables first, deploy the app, migrate the data, and drop old objects only in a later release once nothing reads them. For example, `releases.streaming_links` (legacy jsonb) stays until the app reads the `streaming_links` table.

## 6. Never

- run `supabase/seed.sql` against staging or production;
- run `supabase db reset` against a linked remote project;
- store connection strings, service-role keys or backup keys in the repository, docs or agent prompts.
