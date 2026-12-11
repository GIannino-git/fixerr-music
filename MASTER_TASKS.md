# Master task list

Owner: lead architect. Status values: `todo`, `doing`, `done`, `blocked (reason)`.
Severity maps to priority: Critical = P0, High = P1, Medium = P2, Low/Info = P3.

## Phase A: remediation (in progress)

| # | Task | Source | Owner | Status |
| --- | --- | --- | --- | --- |
| A1 | Rebuild RBAC from the role matrix (8 roles, 29 permissions, `user_roles`) | AUTH-01/02 | lead | done |
| A2 | Lock staff MFA on in production (`ADMIN_REQUIRE_MFA` ignored) | AUTH-07 | lead | done |
| A3 | Shared `safeNext` open-redirect guard in login, callback and MFA; unit test | SEC-02, AUTH-05/06 | lead | done |
| A4 | Role grant/revoke: `canGrant` hierarchy, no self-change, MFA step-up, RPC | SEC-01, AUTH-03 | lead | done (app + DB) |
| A5 | Fix tsc after the RBAC rewrite; remove dead admin nav links | AUTH-13 | lead | done |
| A6 | Password change: recent auth or recovery session; sign out other sessions | SEC-06, AUTH-08 | lead | done |
| A7 | Rate limits: trusted IP header, per-email limits, DB backend in prod, secret salt | SEC-03, AUTH-09/18 | lead | done |
| A8 | Suspension enforced in app and RLS | AUTH-10 | lead + database-architect | done (RLS T133–135; app ban on suspend) |
| A9 | Payment webhook: event and status change in one transaction; transition table | SEC-04 | database-architect | done (DB T190–205; webhook now one RPC call) |
| A10 | Stock aggregated per variant; atomic decrement and discount cap | SEC-05/08 | database-architect | done (DB T176–185 + concurrency test) |
| A11 | Order status: paid/refunded only with finance permissions; revenue needs `finance.view` | AUTH-11/12 | lead | done |
| A12 | Staff input validation (URLs, negative numbers, settings schema per key) | SEC-09, AUTH-14/15 | lead | done |
| A13 | Analytics route: `Origin: null` crash, strip query strings | SEC-10 | lead | done |
| A14 | Generic error messages to users; details only in server logs | SEC-12 | lead | done |
| A15 | Prefetch requests skip CSP/headers in the proxy | SEC-07 | lead | done (static noindex/no-store fallback; matcher kept per Next.js CSP guide) |
| A16 | Checkout claims an email was sent when it was not | HUM-06 | lead | done |
| A21 | QA bugs B1–B7 (quantity validation, per-variant stock, refund transitions, YouTube host check, slug, limit 0) | qa-engineer | lead | done |
| A22 | Integrate DB breaking changes: webhook RPC, audit RPC, register_download, booking user_id, membership plans, permission strings, create_order error codes | database-architect F1–F8 | lead | done (static schema diff: 0 missing tables/RPCs/columns) |
| A23 | HTTP-level role-matrix integration tests | lead brief | qa-engineer | done (256/256 integration; unit 376/376 after QA-UNIT-01 and export fail-closed) |
| A24 | UI/a11y/mobile remediation from baseline audit (contrast, dialog focus traps, overflow, touch targets, focus ring, Button type, logo, footer, 404, empty checkout) + DESIGN_SYSTEM.md, UI_UX_REFINEMENT.md | UI baseline audit 2026-12-11 | ui-ux-designer | doing |
| A25 | SEO remediation: single siteUrl (`src/lib/seo`), no inherited homepage canonical (SEO-01), robots/sitemap dynamic with one fail-safe `indexingAllowed()` (SEO-02/03), og:image + og:type on detail pages, descriptions, WebSite/Breadcrumb/ItemList JSON-LD, docs/SEO.md; indexing stays off | UI baseline audit §7 | seo-performance-specialist (patches) / lead (applied) | done except 3 snippets for UI-owned files (checkout, not-found, events/[slug]): apply after A24. Open: SEO-16 entity name (owner), PERF-01 zod in client bundles |
| A28 | Newsletter: shared site URL (SEO-04); no "check your inbox" when the confirmation email was not sent | SEO-04, honesty rule | lead | done (tsc/eslint/unit 452) |
| A26 | Date display: date-only values shown a day early; host-time-zone dependence; impossible or non-ISO dates (QA-DATE-01..05) | UI baseline audit #5, QA | lead (fix) / qa-engineer (test) | done: strict ISO-8601 `formatDate`; 76 tests pass in 5 time zones; unit 452/452 |
| A27 | Export of personal data fails closed when the audit write fails; `audit()` returns success | QA follow-up | lead | done (unit-tested) |
| A17 | Admin portal pages: users, invitations, security log, settings (modules, payments, currency, shipping, contact, socials), finance report, CSV export, website content + SEO, media library with signed uploads | admin brief | lead | done; not yet tested against Supabase |
| A18 | First-administrator provisioning CLI `scripts/provision-admin.mjs` + docs/ADMIN_SETUP.md | admin brief | lead | done (script); running it needs the owner email + approval |
| A19 | Humanization and visual fixes (HUM-01..22). Next: apply `publicText()` (src/lib/content/placeholder.ts) to hero subheadline, home bio, press-kit bio/riders, pickup address (HUM-11/12), after the UI baseline screenshots finish | HUMANIZATION_AUDIT | lead | todo |
| A20 | Database schema, RLS, RPCs, storage, seed, DB docs | database brief | database-architect | done (12 migrations, 162/162 SQL tests) |

## Phase B: full audit and production certification (queued)

The owner's brief "FULL WEBSITE AUDIT, REMEDIATION & PRODUCTION CERTIFICATION" (10 December 2026) starts once Phase A is integrated and `tsc`, `eslint`, `vitest` and `next build` pass. The message arrived cut off at section 7.

- 20 auditor roles. Existing agents are reused; missing ones are added to `.claude/agents/`.
- Independent parallel audits are read-only. Fixes are assigned by the lead with no overlapping file ownership. Reviews are done by someone other than the author.
- Coverage:
  - Repository and code quality.
  - Functional testing of every page, button, link and form.
  - OWASP/ASVS security with CVSS scores.
  - Account lifecycle and a matrix for 9 roles.
  - Database: RLS, constraints, migrations, backup-restore test in isolation.
  - Backend/API.
- Output: evidence-based scores, a P0–P3 register, and a final status of READY / READY WITH CONDITIONS / NOT READY.
- **Not done without owner approval:** public deployment, production data changes, destructive testing, or testing third-party services.

## Test requests for the qa-engineer (lead does not write tests/** while qa runs)

- Unit tests for `src/lib/admin/media-rules.ts` (allow-lists, size limit, path never derived from the file name) and `src/lib/content/placeholder.ts`.
- HTTP tests: `/admin/export/[resource]` (401/403/404/503, formula-injection escaping) and `saveSetting` partial-object merge.

## Phase C: full-stack backend brief (started 2026-12-11)

Plan: docs/IMPLEMENTATION_PLAN.md. Checkpoint: branch `claude/checkpoint-pre-master-backend`.

| ID | Work package | Owner | Status |
|---|---|---|---|
| C0 | Phase 1 analysis: gap analysis, dead-UI inventory, provider research (docs/research/PROVIDER_RESEARCH_2026-12.md) | lead + Plan/Explore/research agents | done |
| C1 | WP1 database: email log, error log, revisions, soft delete, CMS publish, settings keys, media metadata, newsletter tokens, idempotent orders, RPCs, tests, types | database-architect | doing |
| C2 | WP2a backend foundations: logger, errors, response/query helpers, env validation, instrumentation, health, file signatures, email templates, honest content errors | backend-engineer | doing |
| C3 | WP6 CI, cron config, deployment docs | devops-engineer | doing |
| C4 | WP2b DB-backed backend: delivery log and retry, crons, account self-service, notifications, payment interface, cached public reads, maintenance gate | backend-engineer | queued (after C1, C2) |
| C5 | WP3 admin: CMS, system page, messages, subscriptions, media library, refunds, giveaways | admin-dashboard-engineer | queued (after C4) |
| C6 | WP4 frontend integration: placeholders, account pages, membership flow, states, events | frontend-integration-engineer | queued (after C4) |
| C7 | WP5 tests for all new contracts | qa-engineer | queued (with each WP) |
| C8 | WP7 documentation set (README … PRODUCTION_CHECKLIST) | technical-writer | queued |
| C9 | Independent final audit; Critical and High fixed | senior-code-reviewer, security-engineer | queued |

