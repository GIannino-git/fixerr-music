# Environments and environment variables

Last checked against the code: 11 December 2026 (`.env.example`, every `process.env.*` read in
`src/` and `scripts/`, `src/lib/env.server.ts`, `tests/`). Labels: see [README.md](README.md).

**Never write a real value into this file, the repository, a ticket or a chat.** Values live only in
the hosting dashboards and on the developer's own machine (`.env.local`, which git ignores).

## 1. The three environments

| | Development (local) | Staging | Production |
| --- | --- | --- | --- |
| Purpose | Building and testing on a developer machine | Owner review of a release before it goes live; realistic but **no real customers** | The public site |
| Where it runs | `npm run dev` on the developer's computer | Vercel **Preview** deployments (see [VERCEL_SETUP.md](VERCEL_SETUP.md)) | Vercel **Production** deployment |
| Database | Either none (**demo mode**) or the **local Supabase stack** in Docker (`npx supabase start`) | A **separate** Supabase project used only for staging | The production Supabase project (us-east-1) |
| Content | Demo placeholders, or the local seed (`supabase/seed.sql`) | Test content entered by staff; never a copy of production customer data | Real, approved content only |
| Emails | Not sent (local Mailpit catches Auth emails) | Sent only to staff test addresses | Sent to customers |
| Search engines | n/a | Blocked (`ALLOW_INDEXING` unset) | Blocked until the go-live step in [../SEO.md](../SEO.md) §6 |
| Payments | Manual provider only | Manual provider only | Manual provider only, until the owner approves a live provider |

### Development modes

- **Demo mode** (no database): leave the Supabase variables unset, or set `CONTENT_SOURCE=demo`. The
  site shows labelled placeholder content and does not store customer data. This is how CI builds and
  runs the browser tests. VERIFIED (`src/lib/env.ts`, `.github/workflows/ci.yml`).
- **Local Supabase**: `npx supabase start`, then `npx supabase db reset` (migrations plus seed). Copy
  the local URL and keys from `npx supabase status` into `.env.local`. These are the public
  CLI defaults for your own machine only. VERIFIED (`AGENT_WORKFLOW.md`, `DECISIONS.md` D-007).
- **Integration tests** read `.env.test.local` (git-ignored) with four variables:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and
  `SUPABASE_DB_URL`. The test harness refuses to run unless both URLs point at `127.0.0.1` or
  `localhost`. VERIFIED (`tests/integration/helpers/harness.ts`). The CI job shows how to generate the file:
  ```bash
  npx supabase status -o env \
    --override-name api.url=NEXT_PUBLIC_SUPABASE_URL \
    --override-name auth.anon_key=NEXT_PUBLIC_SUPABASE_ANON_KEY \
    --override-name auth.service_role_key=SUPABASE_SERVICE_ROLE_KEY \
    --override-name db.url=SUPABASE_DB_URL
  ```
  Keep only those four lines in `.env.test.local`, and don't paste the output anywhere.

### Why staging is a separate Supabase project

Preview deployments run code that has not been approved yet. If they shared the production database,
an unreviewed change could read or damage real customer data. A separate project keeps them apart.
Staging may use the Supabase **Free** plan: it pauses when idle and has no automatic backups
(VERIFIED in the research file), which is acceptable because staging holds no real customer data.

### How the app decides it is "production"

`isProductionEnv()` in `src/lib/env.server.ts` treats a deployment as production when
`NODE_ENV=production` **and** `VERCEL_ENV=production`, or when `APP_ENV=production` (for any non-Vercel
host). In production, unsafe settings (demo content, memory store, MFA switched off) stop the app from
starting. VERIFIED (code read on 11 December 2026; the file was still being written by WP2).

## 2. Variable matrix

Columns:
- **Dev / Stg / Prod**: R = required, O = optional, — = leave unset, A = set automatically by the platform (do not set it yourself).
- **Secret**: yes = treat as a password. On Vercel, add it as a *Sensitive* variable where available (UNKNOWN: availability depends on the plan; see [Vercel sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables)).
- **Where to set it**: "Vercel" = Vercel project → Settings → Environment Variables, scoped to Production or Preview ([Vercel docs](https://vercel.com/docs/environment-variables)).

`NEXT_PUBLIC_*` variables are copied into the browser code **at build time**. They must never hold a
secret, and changing one needs a new deployment (VERIFIED: `docs/SEO.md` §1).

### Application: site and content

| Variable | Purpose | Dev | Stg | Prod | Secret | Where to set it |
| --- | --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public origin used for canonical URLs, sitemap and email links; no trailing slash | O (defaults to `http://localhost:3000`) | R (the staging URL) | R (final `https://` origin) | no | Vercel (separate Production and Preview values) |
| `CONTENT_SOURCE` | `supabase` for real content, `demo` for placeholders | O | R = `supabase` | R = `supabase` (the app refuses to start otherwise) | no | Vercel |
| `ALLOW_INDEXING` | `true` lets search engines index the site. Only at the approved launch | — | — (never) | — until go-live, then `true` | no | Vercel (Production only) |
| `APP_ENV` | Declares the environment on hosts other than Vercel (`production`, `staging`, …) | — | O | O on Vercel (`VERCEL_ENV` already says production); R on any other host | no | Host settings |

### Application: Supabase

| Variable | Purpose | Dev | Stg | Prod | Secret | Where to set it |
| --- | --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project API URL | O (local stack) | R (staging project) | R (production project) | no | Vercel. Value from Supabase dashboard → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (anon/publishable) API key; safe in the browser because row-level security protects the data | O | R | R | no, but never reuse it across projects | Vercel. Value from Supabase dashboard → API keys |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key that **bypasses row-level security** (webhooks, provisioning, signed URLs) | O | R | R | **yes** | Vercel (Sensitive). Never in a `NEXT_PUBLIC_` variable |
| `SUPABASE_DB_URL` | Direct Postgres connection string. Used by integration tests (local only) and by the backup operator (`pg_dump`) | O (tests) | — in Vercel | — in Vercel | **yes** (contains the database password) | Only on the backup operator's workstation or a protected CI secret. **Not** in Vercel; the app does not use it |

### Application: security

| Variable | Purpose | Dev | Stg | Prod | Secret | Where to set it |
| --- | --- | --- | --- | --- | --- | --- |
| `IP_HASH_SALT` | Salt for hashing visitor IP addresses (rate limits, analytics); 16+ random characters | O | R | R (the app refuses to start without it) | **yes** | Vercel (Sensitive); different value per environment |
| `TRUSTED_IP_HEADER` | Header that carries the real client IP. Not needed on Vercel (`x-real-ip` is used automatically) | — | — | — on Vercel; R on other hosts | no | Host settings |
| `RATE_LIMIT_BACKEND` | `memory` is for local development only; unset means the shared database counter | O | — | — (`memory` refuses to start) | no | `.env.local` only |
| `ADMIN_REQUIRE_MFA` | Development switch for staff MFA. Production always requires MFA | O | — | — (`false` refuses to start) | no | `.env.local` only |
| `HEALTH_TOKEN` | Token for the detailed health check `/api/health?deep=1` (header `x-health-token`); 24+ characters | O | R | R | **yes** | Vercel (Sensitive) and the uptime monitor (see [MONITORING.md](MONITORING.md)) |
| `CRON_SECRET` | Vercel sends it as `Authorization: Bearer …` when it calls the cron routes (UNKNOWN; see [VERCEL_SETUP.md](VERCEL_SETUP.md) §5). **Not read by the code yet**: the cron routes are still being built (WP2) | — | O (preview deployments do not run crons) | R once the cron routes exist | **yes** | Vercel (Production; Sensitive) |

### Application: email (Resend)

| Variable | Purpose | Dev | Stg | Prod | Secret | Where to set it |
| --- | --- | --- | --- | --- | --- | --- |
| `RESEND_API_KEY` | Sends site emails (contact, booking, order notices). Set together with `EMAIL_FROM` or not at all | O | O (a separate, restricted key) | R | **yes** | Vercel (Sensitive) |
| `EMAIL_FROM` | Sender, for example `FIXERR MUSIC <no-reply@your-domain>`, on a domain verified in Resend | O | O | R | no | Vercel |
| `CONTACT_NOTIFICATION_EMAIL` | Staff inbox for contact form notices | O | O (staff test inbox) | R | no, but internal | Vercel |
| `BOOKING_NOTIFICATION_EMAIL` | Staff inbox for booking notices | O | O | R | no, but internal | Vercel |

Supabase **Auth** emails (sign-up confirmation, password reset) do not use these variables. They go
through the SMTP settings in the Supabase dashboard (see [SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §1.8).

### Application: payments

| Variable | Purpose | Dev | Stg | Prod | Secret | Where to set it |
| --- | --- | --- | --- | --- | --- | --- |
| `PAYMENT_PROVIDER` | `manual` is the only implemented provider | O (`manual`) | `manual` | `manual` | no | Vercel |
| `MANUAL_PAYMENT_INSTRUCTIONS` | Bank-transfer or pickup text shown after checkout | O | O (dummy text) | R before taking orders | no, but contains bank details: owner supplies it | Vercel |
| `PAYMENT_WEBHOOK_SECRET` | HMAC secret for a future payment provider webhook; the endpoint answers 503 while unset | — | — | — until a provider is contracted and approved | **yes** | Vercel (Sensitive) |

### Set automatically (never set these yourself)

| Variable | Set by | Used for |
| --- | --- | --- |
| `NODE_ENV` | Next.js | development/production behaviour |
| `NEXT_RUNTIME` | Next.js | which runtime runs `instrumentation.ts` |
| `VERCEL`, `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA` | Vercel ([system variables](https://vercel.com/docs/environment-variables/system-environment-variables), UNKNOWN: not re-checked) | trusted IP header, production detection, health-check version |
| `CI` | GitHub Actions | Playwright settings |

### Tests and local tools only (never in Vercel)

| Variable | Purpose |
| --- | --- |
| `ALLOW_MEMORY_STORE` | Lets forms store submissions in memory during local tests. Refused in production |
| `E2E_BASE_URL` | Playwright target (default `http://localhost:3100`) |
| `E2E_CHROMIUM_PATH` | Optional Chromium path for machines with a different browser build |
| `BACKUP_RECIPIENT_PUBKEY`, `STAGING_DB_URL` | Backup and restore-drill commands in [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md); operator workstation only. `STAGING_DB_URL` is **secret** |
| `SUPABASE_TELEMETRY_DISABLED`, `DO_NOT_TRACK`, `NEXT_TELEMETRY_DISABLED` | Switch off CLI usage telemetry in CI |

### Settings held in the Supabase dashboard (not environment variables)

| Setting | Secret | Where |
| --- | --- | --- |
| SMTP password for Auth emails (a Resend API key, see the checklist) | **yes** | Supabase → Authentication → SMTP settings |
| CAPTCHA secret (only if CAPTCHA is turned on) | **yes** | Supabase → Authentication → Bot and abuse protection |
| Database password | **yes** | Supabase → Project Settings → Database. Store it in the owner's password manager |

## 3. Gaps found while writing this (for the lead)

- `.env.example` does not list `HEALTH_TOKEN`, `CRON_SECRET`, `APP_ENV` or `SUPABASE_DB_URL` yet.
- `CRON_SECRET` is not read by any code yet, and it is not in `serverEnvSchema` (`src/lib/env.server.ts`).
