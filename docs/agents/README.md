# Project agents

Definitions are in `/.claude/agents/`. The process is in `/AGENT_WORKFLOW.md`.

| Agent | Mode | Tools | Owns |
| --- | --- | --- | --- |
| security-engineer | Audit | Read, Grep, Glob, Bash, WebSearch | Nothing (reports) |
| ui-ux-designer | Implement | Read, Grep, Glob, Bash, Edit, Write | Styles, UI and layout components, page markup |
| humanization-specialist | Implement | Read, Grep, Glob, Bash, Edit, Write | Copy and dictionaries |
| backend-engineer | Implement | Read, Grep, Glob, Bash, Edit, Write | Actions, API routes, `src/lib` |
| database-architect | Implement | Read, Grep, Glob, Bash, Edit, Write | `supabase/**`, database docs |
| auth-admin-specialist | Audit | Read, Grep, Glob, Bash, WebSearch | Nothing (reports) |
| qa-engineer | Implement | Read, Grep, Glob, Bash, Edit, Write | `tests/**`, test configs |
| seo-performance-specialist | Audit | Read, Grep, Glob, Bash, WebSearch | Nothing (reports) |
| devops-engineer | Implement | Read, Grep, Glob, Bash, Edit, Write | `.github/**`, `.env.example`, `docs/deployment/**` |
| copyright-compliance-specialist | Audit | Read, Grep, Glob, Bash, WebSearch | Nothing (reports) |
| mobile-accessibility-specialist | Audit | Read, Grep, Glob, Bash, WebSearch | Nothing (reports) |
| senior-code-reviewer | Review | Read, Grep, Glob, Bash, WebSearch | Nothing (verdicts) |

Every agent has `Agent` in `disallowedTools`, so none can spawn further agents. Audit and review agents also have `Edit`, `Write` and `NotebookEdit` disallowed.

**Caveat:** an agent with `Bash` can still change files through shell commands. Read-only status for audit agents is enforced by instruction and by review, not technically. To enforce it technically, add `Bash` deny rules in `.claude/settings.json`, or a `PreToolUse` hook (see the Claude Code subagent docs).

## Run log

| Date | Agent | Task | Ran as | Report |
| --- | --- | --- | --- | --- |
| 2026-12-10 | database-architect | Schema, RLS, functions, buckets, tests | general-purpose adopting the role file (D-005) | `docs/DATABASE_*.md` |
| 2026-12-10 | security-engineer | Baseline OWASP audit | general-purpose adopting the role file | `docs/audits/SECURITY_AUDIT.md` |
| 2026-12-10 | auth-admin-specialist | Auth and admin gap analysis | general-purpose adopting the role file | `docs/audits/SECURITY_AUDIT.md` |
| 2026-12-10 | ui-ux-designer, mobile-accessibility-specialist, seo-performance-specialist | Baseline visual, accessibility and SEO audit | general-purpose adopting the role files | `docs/audits/UI_UX_REFINEMENT.md` |
| 2026-12-10 | humanization-specialist, copyright-compliance-specialist | Copy, brand and licensing audit | general-purpose adopting the role files | `docs/audits/HUMANIZATION_AUDIT.md` |
| 2026-12-10 | qa-engineer | Unit-test baseline and Playwright smoke tests | general-purpose adopting the role file | `docs/BACKEND_TEST_RESULTS.md` |

## Process incidents

- **2026-12-10, test ownership:** the lead architect wrote `tests/unit/redirect.test.ts`, `admin-coerce.test.ts` and `settings-schema.test.ts` inside the qa-engineer's area while it was running, which replaced one of its files. The qa-engineer kept the new version and moved its own cases to `admin-coerce-fields.test.ts`. Rule from now on: the lead sends test requests to the qa-engineer, or adds new test files only once the qa-engineer has finished. After fixing the bugs, the lead also turned the qa-engineer's `it.fails("BUG: …")` markers into normal tests (`FIXED: …`). Those need review by the qa-engineer or the senior-code-reviewer.
