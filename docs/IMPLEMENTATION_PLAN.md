# Implementation plan: full-stack backend (Phase C)

Date: 11 December 2026. Owner brief: "Master prompt: full-stack backend development" (16 phases).

**Git checkpoint:** branch `claude/checkpoint-pre-master-backend` (commit e15ea5c). Tags are refused by the session's Git proxy, so the checkpoint is a branch.

**Inputs:**
- Phase 1 analysis: backend gap analysis, placeholder and dead-UI inventory, and `docs/research/PROVIDER_RESEARCH_2026-12.md`.
- Existing records: `docs/audits/VULNERABILITY_REGISTER.md` and `MASTER_TASKS.md`.

## 1. Starting point (VERIFIED)

**Stack:** Next.js 16 App Router, React 19, strict TypeScript, Tailwind v4, Supabase (Postgres, Auth, Storage), zod 4, Vitest, Playwright.

**Hosting:** not configured. Nothing is deployed.

**Database:** 13 migrations and 70 tables. Every table has RLS, and `has_permission()` requires MFA (AAL2) for staff. Business rules live in SQL functions: orders, payments, roles, account status and anonymisation.

**Auth and roles:** 8 roles, 29 permissions, TOTP MFA for staff, invitations, and a first-admin provisioning CLI.

**Admin:** users, invitations, security log, settings, finance, content, media, CSV export, and generic resources.

**Tests:**
- 452 unit tests;
- 256 integration tests;
- 162 RLS SQL tests;
- Playwright smoke and axe tests.

**Main gaps (Phase 1 findings):**
1. Staff cannot read the body of contact, partnership or quote messages in admin.
2. Paid membership cannot work end to end, and the membership page breaks on real plan keys.
3. Paid downloads and exclusive media cannot be uploaded from admin (`downloads` and `member-media` buckets).
4. There is no online payment provider (Stripe is not available in Curaçao; see research).
5. There is no editor for page copy, media slots, navigation, footer, announcements or FAQ. The `pages`, `page_sections` and `navigation_items` tables are unused.
6. Placeholder [bracket] text is shown publicly; the `publicText()` helper is unused.
7. Database errors are shown to visitors as "empty"; a settings error switches every module on.
8. Account self-service is missing: deletion, profile edit, email change, MFA reset and booking history.
9. There is no structured logging, no startup env validation, no health endpoint, no CI, no error log, no email delivery log or retry, and no CMS revisions.
10. Customers get no emails on status changes, newsletter unsubscribe is missing, and the dashboard "page views" figure is always zero.

## 2. Architecture decisions (lead; see DECISIONS.md D-009 to D-016)

| Topic | Decision | Why |
|---|---|---|
| ORM | **No Prisma.** Keep supabase-js, RLS and SQL functions. Add generated types (`supabase gen types`). | Prisma connects as a privileged role and would bypass RLS, the main access-control layer. No new runtime dependency. |
| Cache/queue | **No Redis.** Rate limits, the email retry queue and jobs live in Postgres; caching uses Next `unstable_cache` with tags. | Single-artist traffic; no extra cost. Revisit if Supabase metrics show contention. |
| API style | Server actions for forms; route handlers for webhooks, downloads, health, cron and preview. **No `/api/v1`.** | No public API is planned. Versioning is added if one is ever approved. |
| Response shape | `ActionResult` for actions; `{ ok, data } \| { ok:false, error:{ code, message? } }` for routes. | One shape across the app. |
| Logging | `src/lib/log.ts` writes JSON lines with key-based redaction and a request ID. Errors are kept in an `app_errors` table. **Sentry is deferred** (new dependency; owner choice). | No dependency; works on any host. |
| Environment | zod-validated server env, checked at startup (`instrumentation.ts`). Production refuses unsafe flags. | Fail fast instead of half-working. |
| Payments | `manual` (bank transfer or pickup) stays the only live method; `livePayments` stays **off**. Provider interface extended (verify, parse, refund, status). **No fake Sentoo adapter**: build it only after Sentoo confirms its signature scheme, refunds and settlement currency in writing. | Stripe is unavailable in Curaçao. Hucor already uses Sentoo (internal record). |
| Email | Keep Resend. Typed templates, a delivery log (masked recipient plus hash), retry via cron, a per-recipient cap, and preferences honoured. | Already integrated; the free tier fits until launch. |
| Media | Next/image for delivery; magic-byte check after upload; downloads and member-media uploads; replace, delete, metadata and search. **No new image library.** | |
| CMS | `pages`, `page_sections` and `navigation_items` become the source of truth, with draft, preview (Next `draftMode`), publish, unpublish and a `content_revisions` history. Announcements, footer and FAQ included. | Tables already exist. |

## 3. Defaults chosen by the lead (owner can change any of these)

| # | Question | Default used | Reversible |
|---|---|---|---|
| 1 | Account deletion | Immediate anonymisation (`anonymise_user`); orders kept anonymised for accounting; confirmation email | Yes |
| 2 | Soft-deleted content | Purged after 90 days | Yes |
| 3 | CMS revisions | Last 50 per item kept | Yes |
| 4 | Email delivery log | Masked address plus hash, not the full address; kept 12 months | Yes |
| 5 | App error log | Kept 90 days | Yes |
| 6 | Email verification | Required for orders with digital items, membership and giveaway entries; not for browsing or contact forms | Yes |
| 7 | Unpaid bank-transfer orders | Auto-cancelled after 7 days, stock released, customer emailed | Yes |
| 8 | Refunds | Full and partial refunds recorded as `refunds` rows by finance with an MFA step-up; money moved by hand (manual provider) | Yes |
| 9 | Google sign-in | Code built behind a `features.oauth` flag, **off**. Apple not built ($99/year plus 6-monthly key rotation). | Yes |
| 10 | CAPTCHA | Not added (needs an owner site key and a privacy-notice update). Progressive rate limits instead. | Yes |
| 11 | Maintenance mode | Toggle requires `settings.manage`; staff and webhooks bypass it | Yes |
| 12 | Role labels | Admin shows your names: Super Admin, Administrator, Manager (booking, store, finance), Editor (content), Member, Guest. Role keys unchanged. | Yes |
| 13 | Customer opt-outs | Marketing, order updates and booking updates can be switched off; security and receipt emails cannot | Yes |
| 14 | Public API | None, so no versioning | Yes |

## 4. Work packages and exclusive file ownership

| WP | Agent | Owns | Builds | Depends on |
|---|---|---|---|---|
| WP1 | database-architect | `supabase/**`, DB docs | Migrations:<br>- tables: `email_deliveries`, `app_errors`, `content_revisions` + `restore_revision()`;<br>- soft delete on content tables; `pages` status/publish;<br>- new settings keys (`media`, `general`, `branding`, `locale`, `maintenance`, `privacy`, `announcements`, `footer`, `page:*` reviewed flag);<br>- `media_assets` metadata/search; preferences additions; newsletter unsubscribe token;<br>- `orders.client_request_id`; `payments (provider, provider_event_id)`;<br>- RPCs: `system_health()`, `my_sessions()`, giveaway draw RPC, staff MFA reset RPC, `expire_unpaid_orders()`, subscription activation for manual payment;<br>- SQL tests and generated types. | none |
| WP2 | backend-engineer | `src/lib/**` (not admin, seo), `src/app/api/**`, `src/app/actions/**`, `src/app/auth/**`, `src/proxy.ts`, `next.config.ts`, `src/instrumentation.ts`, `src/config/**`, admin server-action files | Foundations first:<br>- `log`, `errors`, `env.server`, response and query helpers, `withAction` / `withRoute`, file signature, email templates.<br>Then:<br>- `/api/health`, crons (email retry, order expiry), `deliver()` and its log, payment interface;<br>- auth actions (verification resend, change email, delete account, preferences, global sign-out, OAuth flag);<br>- public cached client, maintenance gate, request ID, secure cookies;<br>- newsletter confirm via POST and unsubscribe, download-quota fix;<br>- `repo.ts` errors no longer masked as empty; select only public columns;<br>- status-change notifications;<br>- message bodies in the export; uuid checks on bound IDs; money parsing for quotes. | WP1 for DB-backed parts |
| WP3 | admin-dashboard-engineer | `src/app/admin/**` (not server actions), `src/components/admin/**`, `src/lib/admin/**` | - Message detail view;<br>- CMS editor (pages, sections, nav, announcements, footer, FAQ, media slots, page copy, legal review) with draft, preview, publish and revisions;<br>- new settings sections;<br>- `/admin/system` (health, errors, storage, email log, integrations, backups);<br>- subscriptions admin (manual activation), plan approval, giveaway entries and winners;<br>- media search, edit, replace, delete, and downloads/member-media uploads;<br>- refunds UI; orders filters and pagination; relation pickers;<br>- user edit and activity; role labels;<br>- `admin/error.tsx` and `loading.tsx`. | WP1, WP2 |
| WP4 | frontend-integration-engineer | `src/components/**` (not admin), page bodies in `src/app/(site)/**` | - `publicText()` on all bracket copy;<br>- error and empty states;<br>- membership page uses `tier`; subscribe flow (request → manual payment → activation);<br>- account: profile, password, email, preferences, sessions, delete, bookings, MFA management;<br>- newsletter confirm/unsubscribe pages; announcement banner; CMS-driven nav, footer and FAQ; maintenance page;<br>- checkout totals preview; page-view and checkout-start events;<br>- gated cart and checkout; exclusive link flag. | WP2 |
| WP5 | qa-engineer | `tests/**`, test configs | Unit, integration and E2E tests for every new contract. Security regressions, especially that ordinary users cannot reach admin or other users' data. | each WP |
| WP6 | devops-engineer | `.github/**`, `vercel.json`, `docs/deployment/**` | CI (typecheck, lint, unit, build, DB tests, integration, E2E, audit, secret scan); cron schedule; hosted Supabase Auth checklist; monitoring and alerting runbook; environments; rollback | none |
| WP7 | technical-writer | root docs, `docs/**` (not WP1/WP6) | README, ARCHITECTURE, DATABASE, API_DOCUMENTATION, SECURITY, ADMIN_GUIDE, DEPLOYMENT, BACKUP_RESTORE, TEST_REPORT, CHANGELOG, PRODUCTION_CHECKLIST; doc-drift fixes | all |
| Audit | senior-code-reviewer + security-engineer | read-only | Independent final audit; Critical and High findings fixed before any launch recommendation | all |

**Order:**
1. WP1, WP2 foundations and WP6 run in parallel.
2. Then WP2's DB-backed parts.
3. Then WP3 and WP4 in parallel, with WP5 throughout.
4. Then WP7 and the audit.

Each wave ends with tsc, eslint, unit tests, integration tests, RLS SQL tests and a build, followed by a commit on `claude/initial-import`.

## 5. Frozen contracts (names other packages may rely on)

- `src/lib/errors.ts`: `AppError(code, status, publicMessage)`, `toActionResult(e)`
- `src/lib/log.ts`: `log.debug|info|warn|error(scope, msg, ctx?)`, `redact(value)`
- `src/lib/http/response.ts`: `ok(data, init?)`, `fail(code, status, message?)`
- `src/lib/http/query.ts`: `listQuerySchema`, `escapeIlike(s)`
- `src/lib/action-result.ts`: `ActionResult` (unchanged), `AdminState = ActionResult | null`
- `src/lib/security/file-signature.ts`: `sniffStorageObject(bucket, path)`
- `src/lib/email/index.ts`: `deliver(template, to, data, opts)`; `sendEmail` kept as a wrapper
- `src/lib/notifications.ts`: `notify(userId, kind, payload)`
- `src/lib/system/health.ts`: `getSystemHealth()`
- `src/lib/supabase/public.ts`: `createSupabasePublicClient()`
- **DB names:**
  - tables: `email_deliveries`, `app_errors`, `content_revisions`
  - RPCs: `restore_revision()`, `system_health()`, `my_sessions()`, `expire_unpaid_orders()`
  - columns: `pages.status`, `pages.publish_at`, `orders.client_request_id`, `deleted_at` on content tables

## 6. Blocked on the owner (not built as fake functionality)

- **Online payment provider contract:** Sentoo is recommended first, then bank card acquiring.
- **Accounts:** hosting (Vercel Pro recommended), Supabase Pro, Resend domain (SPF, DKIM, DMARC), domain name.
- **Google OAuth credentials** if Google sign-in is wanted; Apple sign-in if wanted.
- **CAPTCHA** site key, if wanted.
- **Real content:** bio, riders, legal texts reviewed by a lawyer, bank-transfer instructions, pickup address.
- **First Super Administrator email**, and **D-008** confirmations.
