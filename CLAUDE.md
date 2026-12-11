@AGENTS.md

# FIXERR MUSIC website: project instructions

Official website, store and fan platform for the artist FIXERR (Instagram @fixerrmusic). It is operated for a business in Curaçao. Treat it as a commercial system holding customer accounts, bookings, orders, payments and paid content.

## Stack

- Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS v4 (`@theme` tokens in `src/app/globals.css`), Framer Motion, lucide-react.
- Supabase: Postgres, Auth, Storage. Clients are in `src/lib/supabase/{server,client,admin,proxy-session}.ts`. The service-role client (`admin.ts`) is `server-only`.
- zod 4 validation (`src/lib/validation/schemas.ts`), React Hook Form, Vitest, Playwright with axe-core.
- Read `node_modules/next/dist/docs/` before using Next.js APIs. This version differs from older training data: `proxy.ts` replaces middleware, and `params` and `searchParams` are async.

## Architecture

```
src/app/(site)/**      public pages (header/footer layout)
src/app/admin/**       admin portal (own layout; server-side permission gate + MFA)
src/app/actions/**     public server actions (forms, auth, checkout, account)
src/app/api/**         route handlers (analytics, webhooks, signed downloads, newsletter confirm)
src/lib/**             business logic: content repo, pricing, booking, payments, rbac, auth, security, email
src/components/**      presentation only (no data access, no secrets)
supabase/migrations/** schema, RLS, functions, storage buckets (the database architect owns these)
tests/{unit,integration,e2e}/**
docs/**                architecture, audits, deployment, guides
```

- Content source: `contentSource()` returns `demo` (seed placeholders, marked `isPlaceholder`) or `supabase`. Demo mode must never write customer data in production.
- Commercial modules sit behind feature flags (`website_settings` key `features`, code defaults in `src/config/site.ts`). `livePayments` and `paidMembership` stay **off** until the owner approves.
- Money is stored as integer cents (USD). XCG is derived at the configured rate. Never use floats for stored money.
- Payment providers sit behind `src/lib/payments`. Only `manual` (bank transfer / pickup) is active. Stripe availability in Curaçao is unverified.

## Coding standards

- Strict TypeScript; no `any` without a comment explaining why.
- Every server action and route handler must, in this order:
  1. validate input with zod;
  2. authenticate on the server;
  3. authorize with `assertPermission()` or an ownership check;
  4. rate-limit public endpoints;
  5. return `ActionResult` (`{ ok: true, data } | { ok: false, error, fieldErrors? }`) or the correct HTTP status code.
- Never show a success message for a failed or unimplemented operation.
- Business logic in `src/lib/**`, never in components.
- No new dependency without a recorded reason in `DECISIONS.md`.
- Before handing off: `npx tsc --noEmit`, `npx eslint`, `npx vitest run`. Run the relevant Playwright specs for UI changes.

## Security requirements (non-negotiable)

- RLS enabled on every table, default deny. The service-role key is used only server-side, and only for operations RLS cannot express (webhooks, provisioning, signed URLs).
- Staff need MFA (AAL2). Nobody can change their own role. The last Super Administrator cannot be removed.
- Secrets live only in environment variables. Never in code, logs, docs, test fixtures or agent prompts. `.env*` is git-ignored.
- CSP with nonces is set in `src/proxy.ts`; security headers in `next.config.ts`. Do not loosen them without a `DECISIONS.md` entry.
- Uploads: signed upload URLs, MIME and size allow-lists, private buckets for paid or personal files, expiring signed download URLs.
- Webhooks: HMAC signature, timestamp tolerance and idempotency key, all verified before any state change.
- No fabricated artist facts, streaming numbers, testimonials, achievements or partnerships. Unverified content stays a marked placeholder and is not published.
- Photos of people need recorded model and photographer releases before publication (`docs/` photo release form). `media-hold/` is never published.

## Agent coordination

See `AGENT_WORKFLOW.md` for the full process. In short:

- The lead architect (main session) owns the plan, assigns work, integrates changes and records decisions in `DECISIONS.md`.
- Each implementation agent has an exclusive file-ownership area, listed in its `.claude/agents/*.md`. Two agents never edit the same file at the same time.
- Audit agents are read-only and report findings with evidence. Fixes are assigned separately.
- No agent approves its own change. The senior-code-reviewer (or the lead) reviews before acceptance, and tests must pass.
- Agents never receive secrets. Local Supabase keys stay in `.env.local` on the dev machine.
- Never fabricate agent execution or test results. Record real command output, including failures.
- No public deployment, production data change, DNS change, purchase or outbound message without explicit owner approval.
