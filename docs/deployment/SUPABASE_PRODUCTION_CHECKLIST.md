# Supabase production checklist

For the hosted **production** Supabase project. Repeat it for the **staging** project too, with the
staging URLs. Labels: see [README.md](README.md).

Most hosted Auth settings have a local equivalent in `supabase/config.jsonc` (the CLI config). The
names and allowed values below were checked against the comments in that file on 11 December 2026
(VERIFIED). The **hosted dashboard** wording and plan limits were not re-opened on that date (UNKNOWN).
Check each linked page as you go. Supabase's own list: [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).

Who does what: the **developer** makes the settings and the **owner** approves, signing below.
Record the date and initials for every line.

## 0. Project

- [ ] Plan: **Pro** for production. The Free plan pauses when idle and has no automatic backups
      (VERIFIED in `docs/research/PROVIDER_RESEARCH_2026-12.md`). Staging may stay on Free.
- [ ] Region: **East US (North Virginia), `us-east-1`**, next to Vercel's `iad1` region. The region
      cannot be changed later without moving the project (UNKNOWN; see
      [Supabase regions](https://supabase.com/docs/guides/platform/regions)). Latency from Curaçao is
      UNKNOWN; measure it from Curaçao before launch.
- [ ] Organisation members: only the owner and the named IT operator. Enable MFA on every Supabase
      **account** that can open the dashboard ([Supabase account MFA](https://supabase.com/docs/guides/platform/multi-factor-authentication), UNKNOWN wording).
- [ ] Store the database password in the owner's password manager. Never in email or chat.

## 1. Authentication (Dashboard → Authentication)

| # | Setting | Value | Why / source |
| --- | --- | --- | --- |
| 1.1 | **Confirm email** | On | Locally `auth.email.enable_confirmations` is `false` for tests; production must confirm addresses. [Email auth](https://supabase.com/docs/guides/auth/passwords) |
| 1.2 | **Minimum password length** | **12** | Matches `strongPassword` in `src/lib/validation/schemas.ts` (min 12). VERIFIED. [Password security](https://supabase.com/docs/guides/auth/password-security) |
| 1.3 | **Password requirements** | **Lowercase, uppercase letters and digits** (`lower_upper_letters_digits`) | `strongPassword` requires a lowercase letter, an uppercase letter and a digit, and no symbol. The three allowed values are listed in `supabase/config.jsonc`. VERIFIED. Do not pick the "symbols" option unless the app schema is changed too, or users will pass the form and then fail at Auth |
| 1.4 | **Leaked password protection** (HaveIBeenPwned check) | On | UNKNOWN: plan availability (listed as a paid-plan feature) on [Password security](https://supabase.com/docs/guides/auth/password-security) |
| 1.5 | **Secure email change** | On (confirm on both old and new address) | Locally `double_confirm_changes: true`. VERIFIED (config) |
| 1.6 | **Secure password change** | On (recent sign-in needed to change password) | Locally `secure_password_change: false`; production should require it. VERIFIED (config option exists) |
| 1.7 | **Sessions** | Access token (JWT) expiry 3600 s. Refresh-token rotation **on**, reuse interval 10 s. Optional: time-box 7 days and inactivity timeout 24 h (owner decision) | Local values: `jwt_expiry 3600`, rotation on, reuse 10. VERIFIED (config). Time-box and inactivity timeout are UNKNOWN for plan availability: [Sessions](https://supabase.com/docs/guides/auth/sessions) |
| 1.8 | **Custom SMTP** | On, through **Resend**: host `smtp.resend.com`, user `resend`, password = a Resend API key **restricted to sending**, sender `no-reply@<your domain>` | Without custom SMTP, the built-in sender is for testing only and heavily rate-limited (UNKNOWN). [Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Resend with Supabase SMTP](https://resend.com/docs/send-with-supabase-smtp) (host, port and user: UNKNOWN, not re-checked) |
| 1.9 | **Email templates** | Branded: confirm sign-up, invite, magic link (unused), change email, reset password, reauthentication. Plain language, FIXERR MUSIC name, no tracking pixels. Links use `{{ .ConfirmationURL }}` or the `token_hash` pattern to `/auth/callback` | [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates). Text supplied by the humanization specialist; HTML reviewed before go-live |
| 1.10 | **Site URL** | `https://<production domain>` (staging: the staging URL) | `site_url` builds email links. VERIFIED (config comment) |
| 1.11 | **Redirect URL allow-list** | Exact URLs only: `https://<production domain>/auth/callback`. Staging: the staging domain `/auth/callback`. **No wildcards in production** | The app's callback route is `src/app/auth/callback/route.ts`. VERIFIED. [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) |
| 1.12 | **Multi-factor (TOTP)** | Enroll **on**, verify **on**. Phone MFA off | Staff need AAL2 (`CLAUDE.md`). Local `auth.mfa.totp` enroll and verify are on. VERIFIED. [TOTP MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp) |
| 1.13 | **Rate limits** | Review after SMTP is set. Start from the local values: sign-in/sign-up 30 per 5 min per IP, token refresh 150 per 5 min, verifications 30 per 5 min. Raise "emails sent per hour" (local value 2) to match the Resend plan | VERIFIED (local values). Hosted defaults UNKNOWN. [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) |
| 1.14 | **CAPTCHA** | Optional, **off** by default (lead default #10 in `docs/IMPLEMENTATION_PLAN.md`). If turned on: Cloudflare Turnstile or hCaptcha, plus a privacy-notice update and app changes to send the token | [Auth CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) |
| 1.15 | **Sign-ups** | On (customers register). Anonymous sign-ins **off**. Manual linking **off** | VERIFIED (local config) |
| 1.16 | **Social providers** | Off. Google only after the owner approves `features.oauth` | `docs/IMPLEMENTATION_PLAN.md` default #9 |
| 1.17 | **Password length ceiling** | Supabase Auth rejects passwords longer than **72 characters** (tested on the local stack, CLI 3.6.0: 72 accepted, 73 rejected with `validation_failed`). VERIFIED | The app schema allows 200; reported to the backend owner |

## 2. Storage

| Bucket | Public | Per-file limit | Allowed types | Source |
| --- | --- | --- | --- | --- |
| `public-media` | yes | 20 MiB | jpeg, png, webp, avif, gif, mp3, mp4 | VERIFIED: `supabase/migrations/20261210001100_storage.sql` |
| `member-media` | no | 50 MiB | jpeg, png, webp, mp3, m4a, mp4, pdf | same |
| `downloads` | no | 50 MiB | mp3, wav, flac, zip, pdf | same |
| `private-uploads` | no | 20 MiB | jpeg, png, webp, pdf | same |

- [ ] After `supabase db push`, confirm in Dashboard → Storage that the four buckets exist with these
      limits, and that only `public-media` is public.
- [ ] Set the **project-wide upload limit** (Storage settings) to at least 50 MiB, or the bucket
      limits cannot be reached. UNKNOWN: per-plan maximums on [Storage file limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
- [ ] Storage files are **not** in database backups. Follow [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) §1.

## 3. Database and network

- [ ] **SSL enforcement** on (reject non-TLS database connections). [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement) (UNKNOWN wording).
- [ ] **Network restrictions** on the direct database connection: the app talks to Supabase over HTTPS
      (PostgREST, Auth, Storage), not over Postgres. So the Postgres port can be limited to the IT
      operator's fixed IP(s) for backups and migrations. If the operator has no fixed IP, record that and
      keep the database password strong instead. [Network restrictions](https://supabase.com/docs/guides/platform/network-restrictions) (UNKNOWN: whether these also apply to the pooler).
- [ ] Data API: only `public` and `graphql_public` schemas exposed (as in `supabase/config.jsonc`).
      Consider turning GraphQL off if unused (owner/developer decision).
- [ ] Do not install extra extensions beyond those the migrations create.

## 4. Backups and point-in-time recovery (PITR)

- Pro includes daily backups kept 7 days (VENDOR CLAIM in the research file). PITR is a paid add-on,
  from about $100/month (VENDOR CLAIM in the research file). [Backups](https://supabase.com/docs/guides/platform/backups).
- **Decision for the owner** (record it in `DECISIONS.md`):
  - **Without PITR**: you can lose up to 24 hours of orders and bookings (RPO 24 h). The daily `pg_dump`
    in [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) gives an off-platform copy.
    Recommended while payments are manual and volume is low.
  - **With PITR**: you can restore to within minutes. Recommended **before** `livePayments` or
    `paidMembership` is switched on.
- [ ] First restore drill done on staging before go-live (procedure §3 of the backup document).

## 5. Migrations to production (approval and backup first)

The full rule is in [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) §4. In short:

1. CI is green on the pull request. That covers `supabase db reset`, the RLS SQL tests and the integration tests.
2. **Written owner approval** for this migration and a time window.
3. **Fresh backup**: `pg_dump` plus a noted Supabase backup or PITR timestamp.
4. Link the project and preview (operator workstation, CLI pinned to the version in `package-lock.json`):
   ```bash
   npx supabase link --project-ref <production-ref>     # asks for the database password; do not paste it into chat
   npx supabase db push --remote --dry-run               # lists the migrations that would run
   npx supabase db push --remote                         # applies them
   ```
   **Important (VERIFIED, CLI 3.6.0 `--help`): `db push` and `db reset` target the *local* database
   unless `--remote` is given.** Never run `db reset --remote` and never add `--include-seed`.
5. Post-checks: policy count, `/api/health?deep=1` returns `ok`, smoke test of sign-in and checkout.
6. Record the migration names, backup ID, time and operator in the operations log.

## 6. API keys and rotation

- The app uses the public anon/publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) and the server-only
  service key (`SUPABASE_SERVICE_ROLE_KEY`). The local CLI also prints newer `PUBLISHABLE_KEY` and
  `SECRET_KEY` values (VERIFIED: `supabase status -o env`, CLI 3.6.0). Whether the app should move to the
  new key format, and the deprecation date of the legacy keys, are UNKNOWN. See [API keys](https://supabase.com/docs/guides/api/api-keys).
  Decide this before go-live.
- **Rotate** a key immediately if it may have leaked (in a log, a commit or a screenshot), and also:
  - the service key, when anyone who had access leaves;
  - the SMTP (Resend) key and `HEALTH_TOKEN`, `CRON_SECRET` and `IP_HASH_SALT`, yearly.
  `IP_HASH_SALT` rotation resets rate-limit counters and breaks continuity of hashed analytics; that is acceptable.
- Rotation steps:
  1. Create the new key in the provider dashboard.
  2. Update the Vercel variable for Production.
  3. Redeploy, and check `/api/health?deep=1`.
  4. Revoke the old key.
  5. Write it in the operations log.
- Rotating the legacy **JWT secret** signs **every user out** and changes both legacy keys at once (UNKNOWN: current behaviour). Plan a window.

## 7. Sign-off

| Section | Done by | Date | Owner approval |
| --- | --- | --- | --- |
| 0 Project | | | |
| 1 Auth | | | |
| 2 Storage | | | |
| 3 Network | | | |
| 4 Backups / PITR decision | | | |
| 6 Keys | | | |
