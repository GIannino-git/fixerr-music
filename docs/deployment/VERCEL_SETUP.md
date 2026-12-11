# Vercel setup

Step-by-step for the developer, with the owner approving each item that costs money or goes public.
**Nothing here has been done.** No Vercel account or project exists for this site (VERIFIED:
`docs/IMPLEMENTATION_PLAN.md` §1, "Hosting: not configured"). Labels: see [README.md](README.md).

## 1. Plan: Pro, not Hobby

- The **Hobby** plan is for personal, non-commercial use only. This site sells merchandise, takes
  bookings and holds customer accounts, so it is commercial. Hobby is **not allowed** here. VERIFIED
  from an excerpt of the [Vercel terms](https://vercel.com/legal/terms) in
  `docs/research/PROVIDER_RESEARCH_2026-12.md`. See also the
  [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines) (UNKNOWN: not re-opened).
- Use **Pro**: $20/month per deploying seat, with $20 usage credit included (VENDOR CLAIM in the research
  file; [Pro plan](https://vercel.com/docs/plans/pro-plan)). One seat is enough at launch.
- The 15-minute email-retry cron in `vercel.json` **cannot deploy on Hobby** (§5).
- Owner approval needed: the purchase. Pay with the business card, and create the team under a
  business email that the owner controls, not a developer's personal account.

## 2. Create the project

1. Vercel dashboard → **Add New → Project** → import the GitHub repository `fixerr-music`. This installs
   the Vercel GitHub app; give it access to **this repository only**.
2. Framework preset: **Next.js** (detected). Leave the build command as `npm run build`. It runs
   `scripts/sync-media.mjs` first, then `next build`, which is the same command CI uses. VERIFIED (`package.json`).
3. Install command: `npm ci`. Output directory: default.
4. **Node.js version: 22.x**, matching CI (`.github/workflows/ci.yml`). Node 22 reaches end of life on
   30 April 2027 (UNKNOWN: not re-checked; see [Node.js releases](https://nodejs.org/en/about/previous-releases)).
   Plan the move to Node 24 in both CI and Vercel before then.
5. **Production branch: `main`.** Every other branch gets a Preview deployment.
6. Region: `vercel.json` sets `"regions": ["iad1"]` (Washington, D.C., USA), next to Supabase
   `us-east-1`. `iad1` is a valid Vercel region code (VERIFIED: the Next.js 16 docs in
   `node_modules/next/dist/docs/.../preferredRegion.md` use it as the example). The `regions` key itself
   is UNKNOWN (not re-opened): [Project configuration](https://vercel.com/docs/project-configuration),
   [Regions](https://vercel.com/docs/regions). Check under Settings → Functions after the first deploy.
   Remove the key if Vercel rejects it; iad1 is believed to be the default anyway (UNKNOWN).

## 3. Environment variables

Use the matrix in [ENVIRONMENTS.md](ENVIRONMENTS.md) §2. In Vercel: Project → Settings →
Environment Variables ([docs](https://vercel.com/docs/environment-variables)).

- Add each variable with the right **scope**:
  - **Production**: the production Supabase project and the production secrets.
  - **Preview**: the **staging** Supabase project and its own secrets. Never production values.
  - **Development**: leave empty; developers use `.env.local`.
- Mark every secret as **Sensitive** where offered ([sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables), UNKNOWN).
- `NEXT_PUBLIC_*` values are built into the browser code. After changing one, **redeploy**.
- Leave `ALLOW_INDEXING` **unset** in both scopes until go-live ([../SEO.md](../SEO.md) §6).
- Never set `ALLOW_MEMORY_STORE`, `RATE_LIMIT_BACKEND=memory` or `ADMIN_REQUIRE_MFA=false`. Production refuses
  to start with them (VERIFIED: `src/lib/env.server.ts`).
- Turn on "Automatically expose System Environment Variables" so `VERCEL_ENV` and
  `VERCEL_GIT_COMMIT_SHA` reach the app ([system variables](https://vercel.com/docs/environment-variables/system-environment-variables), UNKNOWN: the setting's current name).

## 4. Protect preview deployments

Preview URLs run unreviewed code against the staging database. Nobody outside the team should reach them.

- Settings → **Deployment Protection** → **Vercel Authentication** on, for at least "Standard Protection"
  (all previews). [Deployment protection](https://vercel.com/docs/deployment-protection). UNKNOWN: which
  methods each plan includes. Password protection was a paid add-on.
- Do **not** create "protection bypass" tokens unless there is a written reason. If one is created for
  automated tests, treat it as a secret.
- Preview deployments do not run cron jobs (UNKNOWN; see §5). They are also noindex, because
  `ALLOW_INDEXING` is unset.

## 5. Cron jobs and `CRON_SECRET`

`vercel.json` (repository root) declares two cron jobs. Both routes are **not built yet** (WP2). Until
they exist, Vercel's calls get a 404, which is harmless.

| Path | Schedule (UTC) | Meaning |
| --- | --- | --- |
| `/api/cron/email-retry` | `*/15 * * * *` | every 15 minutes: retry failed emails |
| `/api/cron/expire-orders` | `0 9 * * *` | daily at 09:00 UTC (05:00 in Curaçao): cancel unpaid bank-transfer orders older than 7 days and release stock |

How Vercel cron works (all **UNKNOWN**: from Vercel's docs as understood before this session, not re-opened. Confirm on
[Cron jobs](https://vercel.com/docs/cron-jobs), [Usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) and
[Managing cron jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs)):

- **Plan limits:** Hobby allows at most one run per day per job, timed only to within the hour. A
  more frequent schedule fails the deployment. Pro allows schedules down to once a minute. Both plans
  allow up to 100 cron jobs per project.
- Schedules are in **UTC**. Crons run only on the **production** deployment.
- Vercel calls the path with an HTTP **GET**.
- **Securing:** create a project variable named **`CRON_SECRET`** (a random string of at least 32
  characters, Production scope, Sensitive). Vercel then sends `Authorization: Bearer <CRON_SECRET>`
  with each cron request. Each cron route must compare that header in constant time and return 401
  otherwise.
- Vercel does not retry a failed cron run, and a run can occasionally be delivered twice. Both routes
  must be **idempotent**: a second run does nothing harmful.

Requirements for the backend (WP2), which also go into the route code review:
- the `GET` handler;
- a constant-time Bearer check against `CRON_SECRET`, returning 401 when the variable is unset;
- no request body is trusted;
- `CRON_SECRET` added to `src/lib/env.server.ts`, and to `.env.example` (names only).

## 6. Domain, DNS and HTTPS

The domain name is not chosen yet (owner decision; `docs/IMPLEMENTATION_PLAN.md` §6). Once it is:

1. Vercel → Project → Settings → **Domains** → add `www.<domain>` and `<domain>`. Choose one as the
   primary and redirect the other to it ([Domains](https://vercel.com/docs/domains), UNKNOWN wording).
2. At the DNS provider, add the records Vercel shows. Copy them from the Vercel screen, never from a
   guide, because they can change.
3. HTTPS certificates are issued automatically (UNKNOWN: confirm on the Domains page that the
   certificate shows as valid).
4. Set `NEXT_PUBLIC_SITE_URL` (Production) to the primary `https://` origin and redeploy.
5. Update the Supabase **Site URL** and **redirect allow-list** to the same origin
   ([SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §1.10–1.11).

### Email DNS for Resend (SPF, DKIM, DMARC)

Needed so that order and booking emails reach inboxes and cannot easily be spoofed.

1. Resend → **Domains** → add the sending domain (or a subdomain such as `mail.<domain>`).
2. Resend shows the exact records. Add them at the DNS provider as shown ([Resend domains](https://resend.com/docs/dashboard/domains/introduction), UNKNOWN: not re-opened):
   - **SPF**: a TXT record (and an MX record) on the sending subdomain;
   - **DKIM**: a TXT record under `resend._domainkey`.
3. Add **DMARC** yourself: a TXT record at `_dmarc.<domain>`. Start with
   `v=DMARC1; p=none; rua=mailto:<a mailbox the owner controls>`. After 2–4 weeks of clean reports, move to
   `p=quarantine`. Do not put a personal address in this file.
4. Wait for Resend to show the domain as **Verified** before setting `EMAIL_FROM`. Use the same domain
   for the Supabase SMTP sender.

### HSTS

`next.config.ts` already sends `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
(VERIFIED, line 41). Two consequences:

- Every subdomain of the site's domain must serve HTTPS. `includeSubDomains` makes browsers refuse
  plain HTTP for all of them for two years.
- Do **not** submit the domain to the browser preload list (hstspreload.org) until the owner has
  confirmed that no subdomain needs plain HTTP. Removal from the list takes months.

## 7. After the first deployment

- [ ] `https://<preview or production URL>/api/health` returns `{"ok":true,…}` with the commit SHA.
- [ ] `/api/health?deep=1` with the `x-health-token` header returns `ok`. Without the header it returns 404.
- [ ] Security headers are present (`curl -sI https://<url>/` shows the CSP and HSTS headers).
- [ ] `/robots.txt` shows `Disallow: /` (indexing still off).
- [ ] Cron jobs are listed under Project → Settings → Cron Jobs (production only).
- [ ] Note the deployment URL in the release record ([RELEASE_PROCESS.md](RELEASE_PROCESS.md)).
