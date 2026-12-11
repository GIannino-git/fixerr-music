# Agent workflow

How work is split, run, reviewed and integrated on the FIXERR MUSIC project.

## Roles

| Agent | Kind | Writes to |
| --- | --- | --- |
| Lead architect (main Claude Code session) | Owner | Plan, integration, `src/**` outside the areas below while no implementation agent holds them, root docs |
| database-architect | Implementation | `supabase/**`, `docs/DATABASE_*.md`, `docs/DATA_RETENTION.md` |
| backend-engineer | Implementation | `src/app/actions/**`, `src/app/api/**`, `src/app/admin/actions.ts`, `src/lib/**` (not dictionaries), backend docs |
| ui-ux-designer | Implementation | `src/app/globals.css`, `src/components/ui/**`, `src/components/layout/**`, page markup, `docs/architecture/DESIGN_SYSTEM.md` |
| humanization-specialist | Implementation | `src/lib/i18n/dictionaries/**`, copy fields in `src/config/site.ts` and `src/lib/content/seed.ts`, brand and content docs |
| qa-engineer | Implementation | `tests/**`, `vitest.config.ts`, `playwright.config.ts`, test-result docs |
| devops-engineer | Implementation | `.github/**`, `.env.example`, `docs/deployment/**` |
| security-engineer | Audit (read-only) | Report only |
| auth-admin-specialist | Audit (read-only) | Report only |
| seo-performance-specialist | Audit (read-only) | Report only |
| copyright-compliance-specialist | Audit (read-only) | Report only |
| mobile-accessibility-specialist | Audit (read-only) | Report only |
| senior-code-reviewer | Review (read-only) | Verdict only |

Agent definitions live in `.claude/agents/*.md`. Audit agents have `Edit` and `Write` blocked through `disallowedTools`. No agent can spawn further agents (`Agent` is disallowed).

## Process

1. **Plan.** The lead breaks work into tasks in `MASTER_TASKS.md`, each with an owner and a file-ownership area.
2. **Assign.**
   - Independent read-only audits run in parallel.
   - Implementation tasks run in parallel only when their file areas do not overlap. Otherwise they run one after another.
3. **Isolate.** Use `isolation: worktree` (git worktrees) when two implementation agents would otherwise touch the same tree. Worktrees need a committed baseline: see `DECISIONS.md` D-004 for the current situation.
4. **Report.** Every agent returns the report format in its definition, with evidence (file:line, command plus real output) and labelled VERIFIED, ASSUMPTION or UNKNOWN.
5. **Integrate.** The lead applies or merges changes centrally, resolves conflicts and reruns:
   ```bash
   npx tsc --noEmit && npx eslint && npx vitest run
   ```
   then the relevant Playwright specs, then `npm run build` before a release.
6. **Review.** A different agent from the author reviews: the senior-code-reviewer, or the security-engineer for security fixes. Authors never approve their own work.
7. **Record.** Architectural decisions go in `DECISIONS.md`. Status goes in `PROJECT_STATUS.md`. Findings go in the registers under `docs/audits/`.

## Rules

- **One writer per file at a time.** Before parallel implementation, the lead lists each agent's files in the task. Anything outside its list is reported, not edited.
- **No secrets to agents.** Agents never receive real credentials or `.env*` contents. Local Supabase defaults (`postgres:postgres` on `127.0.0.1:54322`) are public CLI defaults and may be used for local tests.
- **Truthful results only.** If a test was not run, say so and why. Failing output is recorded as failing.
- **No external side effects** without explicit owner approval: no deploy, push, DNS, purchase, email to real people, or production database change.
- **Sequential fallback.** If parallel agents are unavailable, the lead runs the same tasks one at a time, in the same order.

## Running the agents

In a fresh Claude Code session in this repository, the project agents load automatically. Ask for one by name, for example "use the security-engineer agent to audit src/app/api".

Agents created during a running session are only picked up by a new session. Until then, the lead launches a general-purpose agent and tells it to adopt the role file. That is how the December 2026 audits were run (see `DECISIONS.md` D-005).

## Severity and priority

| Severity | Meaning | Priority |
| --- | --- | --- |
| Critical | Exploitable now; data breach, account takeover, payment fraud or data loss | P0: launch blocker |
| High | Serious weakness, or a core feature broken | P1: fix before launch |
| Medium | Defence-in-depth gap or notable UX/accessibility failure | P2 |
| Low / Informational | Hardening or polish | P3 |
