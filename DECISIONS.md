# Architecture decision record

Newest last. Format: context, decision, consequences.

## D-001 Keep Next.js App Router + Supabase (2026-12)
- **Context:** the owner asked to preserve the existing architecture unless there is a documented technical reason to change it.
- **Decision:** keep Next.js 16 (App Router, server actions, `proxy.ts`) and Supabase (Postgres, Auth, Storage).
- **Consequences:**
  - Row-level security is the database-level enforcement layer.
  - Hosting fits Vercel, or any Node host that supports Next.js 16.

## D-002 Payments through a provider abstraction, manual provider only (2026-12)
- **Context:** Stripe availability in Curaçao is unverified. Sentoo serves Curaçao, but card acceptance needs an MCB or Banco di Caribe e-merchant account.
- **Decision:** `src/lib/payments` defines a provider interface. Only `manual` (bank transfer or pickup) is active. The `livePayments` flag stays off until the owner approves a provider and a merchant contract exists.
- **Consequences:** no card data ever touches the app. Adding a provider means a provider module, a webhook mapping and owner approval.

## D-003 Money in integer cents, USD base, XCG derived (2026-12)
- **Decision:** store `bigint` cents with a `currency char(3)`. Show XCG at the configured rate (default 1.79 per USD, editable in settings).
- **Consequences:** no floating-point money. The displayed XCG is informational; the charge currency is the stored currency.

## D-004 No commits by agents; baseline snapshot instead of worktrees (2026-12-10)
- **Context:** the repository has only the starter-template commit. The session's permission policy blocked creating a baseline commit, and git worktrees branch from a commit.
- **Decision:**
  - Parallel agents do read-only audits, or work in disjoint file areas in the main tree.
  - Implementation runs centrally (lead) or in exclusive ownership areas.
  - A file-level baseline snapshot is kept outside the repository for before/after review.
- **Consequences:**
  - Worktree isolation becomes available once the owner commits a baseline.
  - The owner should review the work and commit it themselves.

## D-005 Project agents created mid-session run as general-purpose agents adopting their role file (2026-12-10)
- **Context:** Claude Code loads `.claude/agents/*.md` at session start. Agents created during the session are not yet registered as agent types.
- **Decision:** for this session, the lead launches general-purpose agents told to adopt the matching role file (tools, ownership, restrictions, report format).
- **Consequences:**
  - Tool restrictions in the frontmatter are not enforced by the harness in this mode; the agents follow them by instruction.
  - From the next session on, the named agents load with enforced tool lists.

## D-006 Eight roles, permission matrix enforced in code and database (2026-12-10)
- **Decision:** the matrix in `docs/ROLE_PERMISSION_MATRIX.md` is the source of truth.
  - Roles are stored in `user_roles`.
  - Permissions are checked in `src/lib/rbac.ts` (server) and `public.has_permission()` (RLS).
  - VIP is derived from an active subscription, never assigned by hand.
  - Staff permissions require an MFA session (AAL2) in both layers.
- **Consequences:** a test keeps the two copies of the matrix identical.

## D-007 Local Supabase stack for development and tests (2026-12-10)
- **Context:** the backend and security work must be verified against real Postgres, Auth and Storage, not mocks.
- **Decision:** use the Supabase CLI local stack (Docker), with images pulled from Docker Hub because the default registry is blocked in this environment. Studio, edge runtime, analytics, realtime and pooler are excluded to keep it light.
- **Consequences:**
  - Integration tests need Docker and `npx supabase start`.
  - CI can run the same stack on GitHub Actions.

## D-008: Database deviations awaiting owner confirmation (2026-12-10)

These were proposed by the database-architect and integrated by the lead. They are **pending owner confirmation**:

1. A payment may move from `payment_failed` to `paid` or `cancelled`, so a customer can retry after a failed attempt. `cancelled → paid` and `refunded → paid` remain impossible.
2. `payments.provider_event_id` is unique across all providers, not per provider. This is safe while only one provider is used.
3. Approving giveaway rules needs `settings.manage`, which only the Super Administrator has.
4. Financial records are kept for 10 years. **Assumption:** the Curaçao retention period has not been checked; an accountant must confirm it.
5. Storage buckets are capped at 50 MiB locally. Production limits for WAV and video are not decided yet.
6. The membership plan field `approved` cannot be edited in the admin form (separation of duties). For now, approval is a database change by a Super Administrator until an approval screen exists.
