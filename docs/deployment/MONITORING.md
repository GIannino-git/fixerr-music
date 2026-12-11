# Monitoring and alerting

How we find out that the site is down or failing before customers tell us. Labels: see [README.md](README.md).
Status on 11 December 2026: the health endpoint and the error table exist in the working tree (WP1/WP2,
not yet committed). The admin system page is **coming** (WP3). Nothing is being monitored yet, because
nothing is deployed.

## 1. Health endpoint `/api/health`

VERIFIED by reading `src/app/api/health/route.ts`:

| Request | Answer | Use |
| --- | --- | --- |
| `GET /api/health` | `200 {"ok":true,"data":{"status":"ok","version":"<commit>"}}`. No database call, no secrets | **Liveness**: is the app running? Safe to call from anywhere |
| `GET /api/health?deep=1` with header `x-health-token: <HEALTH_TOKEN>` | `200` with checks (env, database, email configured, payment provider), or `503 unhealthy` | **Readiness**: can the app reach the database, and is its configuration safe? |
| `?deep=1` with a missing or wrong token | `404`, as if the route did not exist | Hides the detailed check from the public |

- `HEALTH_TOKEN` is a secret of at least 24 characters (shorter values are reported as `too_short`).
  Set it in Vercel and in whichever tool runs the deep check. Never put it in a URL query string,
  because URLs end up in logs.
- The answers contain fixed codes only: no hostnames, no values, no error text.
- `/api/**` is outside the proxy matcher, so maintenance mode does not block the health check.

## 2. Uptime monitoring (UptimeRobot, free plan)

UptimeRobot Free: 50 monitors at 5-minute intervals (VENDOR CLAIM, research file;
[pricing](https://uptimerobot.com/pricing)). Before you rely on it, check two things on the pricing and terms
pages (both **UNKNOWN**):
- whether the free plan allows **commercial** use;
- whether it allows **custom HTTP headers**, which the deep check needs.

Setup (the owner creates the account with a business email):

| Monitor | Type | URL | Interval | Alert when |
| --- | --- | --- | --- | --- |
| Site up | HTTP(s), keyword "`\"status\":\"ok\"`" | `https://<domain>/api/health` | 5 min | down for 2 checks in a row |
| Home page | HTTP(s) | `https://<domain>/` | 5 min | down or status ≥ 500 |
| Readiness | HTTP(s), custom header `x-health-token` (only if the plan allows headers) | `https://<domain>/api/health?deep=1` | 5 min | status is not 200 |
| SSL certificate | built into the HTTP monitor | | | expires within 14 days |

If custom headers are not available for free: keep the two public monitors. Check readiness from the
admin system page (§4) during the daily check, and decide whether to pay for a plan with headers.

Alternatives (owner decision): Better Stack, or a scheduled GitHub Actions job. The GitHub option uses
Actions minutes and needs `HEALTH_TOKEN` stored as a repository secret.

## 3. Application error log (`app_errors` table)

VERIFIED (`supabase/migrations/20261212000100_ops_logs.sql`, uncommitted work by WP1):

- one row per server error: level, scope, code, redacted message, request ID, path, and a hashed user ID;
- no emails, no raw user IDs, no secrets;
- append-only; kept 90 days (`docs/IMPLEMENTATION_PLAN.md` default #5).

Written by `src/lib/log.ts` (WP2). Each error also appears as a JSON line in the **Vercel runtime logs**,
with the same request ID. Customers can quote the request ID (`x-request-id` response header), and staff
can search for it.

## 4. Admin system page (`/admin/system`, coming in WP3)

Planned content (`docs/IMPLEMENTATION_PLAN.md` WP3):
- health checks;
- recent errors;
- storage use;
- email delivery log;
- integration status;
- backup notes.

Restricted to staff with the right permission and MFA. Until it exists, read `app_errors` and
`email_deliveries` in the Supabase table editor (staff with dashboard access only).

## 5. Sentry (optional: owner decision)

- **Deferred** by D-010 (`DECISIONS.md`): it would add a dependency, and the built-in log covers launch.
- Free "Developer" plan: 5,000 errors/month, 1 user (VERIFIED in the research file; [Sentry pricing](https://sentry.io/pricing/)).
- Reasons to add it later: grouped errors, stack traces with source maps, browser errors (the current log
  only sees the server), and release tracking.
- Reasons not to (the counter-case):
  - another processor of visitor data, which needs a privacy-notice update and data-processing terms;
  - a new dependency (`DECISIONS.md` entry required);
  - CSP changes for the browser SDK.
- If approved:
  - store the DSN as an environment variable;
  - scrub personal data (`sendDefaultPii: false`);
  - sample traces at a low rate;
  - add a `DECISIONS.md` entry.

## 6. Alert routing

| Alert | Goes to | Expected response |
| --- | --- | --- |
| Uptime monitor down (site or readiness) | IT operator by email **and** mobile app push; owner by email | Acknowledge within 1 hour during business hours; follow [../INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) |
| SSL expiring | IT operator | Fix within 3 days |
| Vercel deployment failed (Vercel email) | Developer | Fix or roll back ([ROLLBACK.md](ROLLBACK.md)) |
| CI failing on `main` (GitHub email) | Developer | Fix before the next release |
| Supabase usage or billing warnings | Owner and IT operator | Review the plan and costs ([COSTS.md](COSTS.md)) |
| Resend bounces or complaints rising | IT operator | Check DNS (SPF/DKIM/DMARC) and recipient lists |

Use a shared mailbox (for example an "ops@" alias on the business domain), not a personal address, so
alerts survive staff changes. Do not write real addresses in this repository.

## 7. Routine checks

**Daily (5 minutes, IT operator)**
- [ ] Uptime monitor is green; there were no overnight incidents.
- [ ] `app_errors`: any new `error` or `fatal` rows since yesterday? Group them by `scope` and `code`.
- [ ] Orders awaiting bank transfer: are any close to the 7-day auto-cancel?
- [ ] Email delivery log: any failures that the retry job did not clear?

**Weekly (30 minutes)**
- [ ] Security log in admin: failed sign-ins, role changes, MFA resets. Can each one be explained?
- [ ] Supabase dashboard: database size, storage size, Auth users, and usage against plan limits.
- [ ] Vercel: function errors and usage against the included credit.
- [ ] Resend: delivery rate, bounces, and daily volume against the plan cap (the free plan caps at 100 per day).
- [ ] GitHub: Dependabot or `npm audit` alerts; open CI failures.
- [ ] A backup was taken each day ([../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md)).

**Monthly (1–2 hours)**
- [ ] Review invoices against [COSTS.md](COSTS.md).
- [ ] Review staff accounts and roles: remove leavers, and check that every staff account has MFA.
- [ ] Rotate any key due under [SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §6.
- [ ] Apply dependency updates through a pull request (CI must pass).
- [ ] Every quarter: the restore drill ([../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md) §3).
