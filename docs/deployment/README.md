# Deployment documentation

Who this is for: the owner (plain-English checklists) and the developer who sets up hosting.
Nothing in this folder has been carried out yet. **The site is not deployed.** Every hosted step
needs the owner's written approval first (see [RELEASE_PROCESS.md](RELEASE_PROCESS.md)).

| Document | What it covers |
| --- | --- |
| [ENVIRONMENTS.md](ENVIRONMENTS.md) | Development, staging and production, and every environment variable (names only) |
| [VERCEL_SETUP.md](VERCEL_SETUP.md) | Hosting project, region, env vars, protected previews, cron, domain, DNS, HTTPS |
| [SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) | Hosted database and Auth settings, storage, network, backups, migrations, key rotation |
| [RELEASE_PROCESS.md](RELEASE_PROCESS.md) | Branch, pull request, CI, preview, owner approval, production, go-live |
| [MONITORING.md](MONITORING.md) | Health checks, uptime monitor, error log, alerts, routine checks |
| [ROLLBACK.md](ROLLBACK.md) | Undoing a bad release: instant rollback, forward-fix migrations, restore, kill switches |
| [COSTS.md](COSTS.md) | Monthly cost estimate with dates and sources |

Related: [../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md),
[../INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md), [../SEO.md](../SEO.md), and the CI workflow
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).

## How facts are labelled

- **VERIFIED**: seen in this repository, in command output, or in the dated research file
  `docs/research/PROVIDER_RESEARCH_2026-12.md`.
- **UNKNOWN**: vendor behaviour taken from the vendor's documentation as understood before
  11 December 2026. The pages were **not** re-opened on that date, because the session network
  blocked vercel.com and supabase.com. Open the linked page and confirm before you rely on it.
  Plans, limits and prices change.
