# Release process

From a code change to the live site. Labels: see [README.md](README.md).

```
branch ──► pull request ──► CI green ──► review ──► Vercel preview (staging)
       ──► owner approval ──► merge to main ──► production deployment ──► post-release checks
```

Nobody deploys to production, runs a production migration, changes DNS or sends real customer email
without the **owner's written approval** for that release (`CLAUDE.md`, `AGENT_WORKFLOW.md`).

## 1. Branch

- Work on a branch off `main`. Name it after the change, for example `fix/checkout-totals` (agents use `claude/…`).
- One change per branch, kept small. Database changes go in a new migration file under
  `supabase/migrations/` (owner: database architect).

## 2. Pull request and CI

Open a pull request into `main`. CI (`.github/workflows/ci.yml`) runs automatically:

| Job | What it proves |
| --- | --- |
| `verify` | Clean install (`npm ci`); type check (`tsc`); lint (`eslint`); unit tests (`vitest`); the production build in demo mode; no high or critical audit findings in production dependencies (`npm audit`) |
| `database` | Local Supabase on the runner: every migration plus the seed applies from scratch (`supabase db reset`); RLS SQL tests; the concurrency test; integration tests over HTTP |
| `e2e` | The built app in demo mode passes the Playwright smoke and accessibility tests (desktop and mobile Chromium) |
| `secrets` | gitleaks scans the full git history; any finding fails the job (values redacted in the log) |

Rules:
- All four jobs must be green. A red job is fixed, never skipped.
- On failure, the e2e job uploads screenshots and the server log, and the secrets job uploads its
  report. Both are kept **7 days**.
- To reproduce locally, run the same commands. See [ENVIRONMENTS.md](ENVIRONMENTS.md) §1.
- No secrets are needed. CI only uses the local Supabase keys generated on the runner, and masks them.

**Recommended repository settings** (owner or admin, in GitHub → Settings; not done yet):
- Protect `main` with a ruleset:
  - require a pull request;
  - require the four CI checks;
  - require 1 approval;
  - block force pushes and deletion.

  See [About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) (UNKNOWN: plan availability for **private** repositories on the free GitHub plan).
- Actions → General → Workflow permissions: **Read repository contents** (the workflow also sets
  `permissions: contents: read`).
- Actions minutes: private repositories have a monthly free allowance, and then usage is billed. A full CI run
  uses roughly 15–25 runner minutes (estimate, not measured on GitHub). See
  [Actions billing](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions) (UNKNOWN: current allowance).

**Updating pinned actions.** Actions are pinned to commit SHAs. To update one:
1. Run `git ls-remote --tags https://github.com/<owner>/<repo>`.
2. Take the SHA of the new release tag. For an annotated tag, use the `^{}` line.
3. Change the SHA and the version comment together.

The gitleaks binary is pinned by version and SHA-256. Take the new hash from that release's
`gitleaks_<version>_checksums.txt`.

## 3. Review

- A different agent or person from the author reviews: the senior code reviewer, or the security
  engineer for security changes. Authors never approve their own change.
- The reviewer checks the CI results and the diff, including every `supabase/migrations/` file.

## 4. Preview (staging)

- Vercel builds a **Preview** deployment for the branch, using Preview-scoped variables, which point
  to the **staging** Supabase project ([VERCEL_SETUP.md](VERCEL_SETUP.md) §3–4).
- If the release has a migration, apply it to **staging** first (`npx supabase db push --remote` against
  the staging project ref), then test the preview.
- The owner, or the owner's delegate, checks the preview: the changed pages, a test order with manual
  payment, sign-in, and anything named in the pull request.

## 5. Owner approval

Record it in the pull request, or in writing that is copied there:
- what is being released (PR link);
- whether a production migration is included, and the backup ID taken before it;
- the time window;
- the approver's name and date.

## 6. Production

1. If there is a migration: take a **fresh backup**, then run
   `npx supabase db push --remote` against production
   ([SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §5). The database goes
   **before** the code, and the migration must be backwards compatible (expand, then contract).
2. Merge the pull request into `main`. Vercel builds and promotes the production deployment.
3. Post-release checks (within 15 minutes):
   - `/api/health` and `/api/health?deep=1` return ok;
   - the home page and a changed page load;
   - a test sign-in works, and a checkout with manual payment works;
   - no new `app_errors` rows.
4. If anything fails: [ROLLBACK.md](ROLLBACK.md).
5. Log the release: the date, the PR, the deployment URL, the migration names and the backup ID.

## 7. Go-live (first public launch only)

The first launch has extra steps. Do them in this order, each with owner approval:

1. Hosted setup complete:
   - [VERCEL_SETUP.md](VERCEL_SETUP.md);
   - [SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) signed off;
   - backups running, with one restore drill done on staging.
2. Domain and email DNS verified (SPF, DKIM, DMARC). `NEXT_PUBLIC_SITE_URL` is set to the final
   origin, followed by a fresh build.
3. Monitoring live ([MONITORING.md](MONITORING.md)), with alerts reaching the right people.
4. Content checks: no placeholders, verified artist facts only, photo releases on file, and the legal
   texts reviewed.
5. **Search engine go-live**: follow the launch checklist in [../SEO.md](../SEO.md) §6. Setting
   `ALLOW_INDEXING=true` lifts the robots meta tag **and** `robots.txt` **together**. Never change one
   without the other ([../SEO.md](../SEO.md) §5). Then redeploy and run the `curl` checks listed there.
6. Record the launch in `DECISIONS.md` and `PROJECT_STATUS.md`.

`livePayments` and `paidMembership` stay **off** at launch. Turning either on is a separate,
owner-approved release.
