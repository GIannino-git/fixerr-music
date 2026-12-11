# Backend test results

## Integration tests (role matrix)

Recorded by the qa-engineer on 2026-12-11 against the **local** Supabase stack only (API `127.0.0.1:54321`, DB `127.0.0.1:54322`, GoTrue `v2.199.0`, TOTP MFA enroll/verify enabled). Latest run: after `supabase db reset` with 13 migrations applied, including `20261211000100_restrict_audit_writes.sql`. The harness refuses to start if the API or DB URL is not a loopback address.

### What runs

| File | Purpose |
| --- | --- |
| `tests/integration/helpers/harness.ts` | Throwaway users via the Auth admin API (`email_confirm: true`, emails `qa+<role>-<run>-<rand>@example.test`), password sign-in, real TOTP enrolment and `mfa.challengeAndVerify`, teardown |
| `tests/integration/helpers/totp.ts` | RFC 6238 TOTP (HMAC-SHA1, 30 s, 6 digits) with `node:crypto`; no new dependency |
| `tests/integration/totp.test.ts` | RFC 6238 Appendix B vectors and an RFC 4648 base32 vector (checks the harness itself) |
| `tests/integration/role-matrix.test.ts` | 249 HTTP-level tests (PostgREST, Auth, Storage) across all roles |
| `vitest.integration.config.ts` | Separate config: loads `.env.test.local` into `process.env` (values never printed), serial execution |

Roles are granted the way production grants them. The first `super_admin` is provisioned with `rpc('provision_super_admin')` (service role), then the super_admin's own **aal2** session calls `assign_role` for admin, content_manager, booking_manager, store_manager and finance_manager. Each staff account then enrols TOTP and verifies it. The aal1 checks use a second password login made **after** enrolment (`currentLevel aal1`, `nextLevel aal2`). VIP is an active subscription to the seeded `vip` plan, inserted with the service role.

Teardown (afterAll) deletes only what the run created: storage probe objects, orders/payments/bookings/products/releases/giveaways/settings/invitations keyed by recorded ids or the run prefix (local `psql`), then every created auth user through `auth.admin.deleteUser`. The run's super_admin is by design the last one and cannot be deleted through Auth. Teardown therefore removes only that run's `super_admin` grant inside one transaction with `session_replication_role = replica`, then deletes the user. `audit_logs` rows remain: the table is append-only by design.

### Command and result

```
$ npm run test:integration        # = vitest run --config vitest.integration.config.ts
 Test Files  2 passed (2)
      Tests  256 passed (256)
exit code 0
```

That is the latest run, after the QA-INT-02 fix. The `write_audit_log` test was replaced by two denial tests (anonymous, registered) plus a service-role `write_audit_log_as` actor check. Before the fix, the suite gave `254 passed`, exit 0, in 4 consecutive runs (runs 2 to 5; run 3 used `--reporter=verbose`). Nothing was retried to reach green. After the runs, the DB had 0 auth users, 0 orders, 0 payments, 0 `qa-` products, 0 invitations and 0 super_admin grants left over.

Earlier runs while the harness was being built, recorded for transparency:
- Run 1: exit 1. This was a harness bug: the generated emails contained uppercase letters, and `bookings_email_check` (`email = lower(email)`) rejected them. Fixed in the harness; the app was not at fault.
- A manual probe before that, run right after the containers restarted, saw one `auth.admin.deleteUser` time out (GoTrue `request_timeout` at 10 s). The retry took 1.5 s. Teardown retries a delete once on failure and reports anything it could not delete.

Other checks run at the same time: `npx tsc --noEmit` exit 0; `npx eslint tests/integration vitest.integration.config.ts` exit 0; `npx vitest run` (unit) exit 0, 296 passed; `npx playwright test --trace off` exit 0, 60 passed, 2 skipped (demo-mode skips).

### Staff capability matrix at aal2 (expected from `src/lib/rbac.ts`, observed over HTTP)

Every cell is a separate test. "allow" means the request succeeded or returned the row; "deny" means an RLS or privilege refusal, or zero rows. Each capability has at least one role that is allowed, using the same payload shape, so a deny cannot come from a broken fixture.

| Capability (permission) | SA | AD | CM | BM | SM | FM |
|---|---|---|---|---|---|---|
| read another user's order (orders.view) | allow PASS | allow PASS | deny PASS | deny PASS | allow PASS | allow PASS |
| read another user's order_items (orders.view) | allow PASS | allow PASS | deny PASS | deny PASS | allow PASS | allow PASS |
| read payments (finance.view) | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS | allow PASS |
| read another user's booking (bookings.manage) | allow PASS | allow PASS | deny PASS | allow PASS | deny PASS | deny PASS |
| update another user's booking (bookings.manage) | allow PASS | allow PASS | deny PASS | allow PASS | deny PASS | deny PASS |
| read audit_logs (security.view) | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS | deny PASS |
| read another user's roles (users.view or admins.manage) | allow PASS | allow PASS | deny PASS | allow PASS | allow PASS | allow PASS |
| read another user's profile (users.view) | allow PASS | allow PASS | deny PASS | allow PASS | allow PASS | allow PASS |
| insert a product (store.manage) | allow PASS | allow PASS | deny PASS | deny PASS | allow PASS | deny PASS |
| update a product (store.manage) | allow PASS | allow PASS | deny PASS | deny PASS | allow PASS | deny PASS |
| insert a release (music.manage) | allow PASS | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS |
| insert a giveaway draft (giveaways.manage) | allow PASS | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS |
| write a page:* website setting (content.manage) | allow PASS | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS |
| write a system website setting (settings.manage) | allow PASS | deny PASS | deny PASS | deny PASS | deny PASS | deny PASS |
| read a non-public website setting (settings.manage) | allow PASS | deny PASS | deny PASS | deny PASS | deny PASS | deny PASS |
| call staff_set_order_status (orders.manage) | allow PASS | allow PASS | deny PASS | deny PASS | allow PASS | deny PASS |
| create a content_manager staff invitation (admins.manage) | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS | deny PASS |
| read storage downloads/ (music.manage or store.manage) | allow PASS | allow PASS | allow PASS | deny PASS | allow PASS | deny PASS |
| read storage member-media/ (memberships.manage) | allow PASS | allow PASS | allow PASS | deny PASS | deny PASS | deny PASS |
| read storage private-uploads/ (any staff at aal2) | allow PASS | allow PASS | allow PASS | allow PASS | allow PASS | allow PASS |
| `my_permissions()` equals `rolePermissions[role]` | PASS | PASS | PASS | PASS | PASS | PASS |

### Role × rule results

| Rule | anon | registered | vip | staff aal1 | staff aal2 | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Published public releases readable; VIP release only for VIP | read public only | public only | public + VIP | n/a | n/a | PASS |
| No rows from profiles, user_roles, orders, order_items, payments, bookings, user_addresses, digital_downloads, audit_logs, subscriptions, staff_invitations, non-public setting | none | own only | own only | none (all 6 roles) | per matrix | PASS |
| IDOR, A vs B: profile, orders, order_items, payments, bookings, booking history, addresses, digital_downloads, `downloads` view, user_roles, preferences, another user's subscription | n/a | 0 rows (12 tables), plus B reads its own (11 positive controls) | n/a | n/a | n/a | PASS |
| A cannot update B's profile; cannot update, delete or insert B's address | n/a | refused, data unchanged | n/a | n/a | n/a | PASS |
| No direct writes to orders, digital_downloads, bookings; own status/email protected | n/a | permission denied | n/a | n/a | n/a | PASS |
| signUp metadata `role`/`roles`/`role_key`/`is_staff` ignored | n/a | `registered_user` only; `my_permissions()` = [] | n/a | n/a | n/a | PASS |
| Nobody changes own roles (`assign_role` self → super_admin, `revoke_role` self) | n/a | refused | n/a | n/a | refused for all 6 roles | PASS |
| Direct insert into user_roles | n/a | permission denied | `vip_member` refused even for service role (`role_not_assignable`) | n/a | n/a | PASS |
| Admin cannot grant admin / super_admin / finance_manager; can grant and revoke booking_manager | n/a | n/a | n/a | refused | as stated | PASS |
| CM/BM/SM/FM cannot grant roles; admin cannot revoke or suspend a finance_manager | n/a | n/a | n/a | n/a | refused | PASS |
| Last super_admin: self revoke/suspend refused; admin revoke/suspend refused; service role profile suspend and user_roles delete refused (`last_super_admin`); `auth.admin.deleteUser` refused; second provisioning without `p_force` refused | n/a | n/a | n/a | n/a | as stated | PASS |
| Service-role-only RPCs: create_order, set_order_payment_status, register_download, provision_super_admin, write_audit_log_as, anonymise_user, rate_limit_hit | `permission denied for function` | same | n/a | n/a | n/a | PASS (14 tests) |
| Insert into audit_logs / payments | permission denied | permission denied | n/a | n/a | n/a | PASS; service_role direct insert into payments also denied |
| `write_audit_log` RPC (after the QA-INT-02 fix) | `permission denied for function`, no row written | same | n/a | n/a | n/a | PASS; the service-role `write_audit_log_as` records the actor id passed by the server |
| Payments: same provider_event_id twice | n/a | n/a | n/a | n/a | n/a | `processed` then `duplicate`, 1 row: PASS |
| Payments: second distinct paid event | | | | | | `ignored:already_paid`: PASS |
| Payments: amount mismatch | | | | | | `ignored:amount_mismatch`, order stays `awaiting_payment`, row recorded: PASS |
| Payments: cancelled → paid (webhook) and staff cancelled → paid | | | | | | `ignored:transition_cancelled_to_paid`; staff gets `order_invalid_transition`: PASS |
| Storage private buckets (downloads, member-media, private-uploads): list, download, signed URL, public URL; upload | nothing | nothing; upload refused | nothing | download refused in all 3 buckets | per matrix (SA positive control lists and reads) | PASS |
| Staff invitation: admin creates CM invite; finance invite refused; aal1 admin refused; other email at aal2 → `invitation_invalid`; matching email at aal1 → `mfa_required`; at aal2 → `content_manager`; reuse → `invitation_invalid` | | | | | | PASS |
| Suspension by admin (aal2): user's existing session loses own profile, addresses, preferences, roles; inserts refused; history row records the admin; suspended CM loses all permissions at once | | | | | | PASS |

### Bugs found

No assertion failed, so the suite did not expose an access-control bug in the HTTP layer. Observations for the owners (none are marked `it.fails`):

1. **Auth admin delete of the last super_admin returns HTTP 500.** The GoTrue log shows `"status":500` with `ERROR: last_super_admin: ... (SQLSTATE 23514)`. The protection holds, but the app gets a generic server error. Any admin UI or script that deletes accounts should map this to a clear message. Owner: backend-engineer.
2. **QA-INT-02 (fixed):** `write_audit_log` was executable by every authenticated user. Fixed by `supabase/migrations/20261211000100_restrict_audit_writes.sql`. The integration suite now asserts that anonymous and registered calls are denied and write no row (PASS).
3. **The last super_admin cannot be cleaned up through any API.** This is by design, but tests and offboarding runbooks need a documented break-glass procedure. The harness uses a scoped superuser statement for local teardown only.
4. **`vitest.integration.config.ts` triggers a Vite warning** ("ESM syntax in a file loaded as CommonJS", because package.json has no `"type"`). This is harmless today and will matter when Vite's native config loader becomes the default. `vitest.config.ts` has the same pattern.

### Test order dependency: `supabase/tests/rls_test.sql` T131

`rls_test.sql` T131 (`supabase/tests/rls_test.sql:296`) counts **every** `role.revoked` row in `audit_logs`. The table is append-only, and the integration suite's "admin can grant and revoke booking_manager" test leaves one `role.revoked` row per run. Run `rls_test.sql` on a fresh DB, or before the integration suite. Reproduced on 2026-12-11:

```
psql ... -f supabase/tests/rls_test.sql   (fresh DB, before integration)  exit 0, 162 PASS, "ALL RLS TESTS PASSED"
npm run test:integration                                                    exit 0, 256 passed
psql ... -f supabase/tests/rls_test.sql   (after one integration run)      exit 3, 100 PASS, then
  ERROR:  FAIL: T131 revoke_role audited (expected 1, got 2)
```

Recommended fix (owner: database-architect): scope T131 to its own target, e.g. `... where action = 'role.revoked' and entity_id = 'bbbbbbbb-0000-4000-8000-000000000002'`. The integration suite cannot remove its audit rows, because audit_logs is append-only by design.

### Not covered (scope limits)

- Route handlers and server actions under `src/app/**` were not exercised. This suite tests Supabase's HTTP surface directly. App-level `assertPermission()` and rate limiting need tests against the dev server.
- The other `website_settings` permission keys (`features`/modules.manage, branding, seo) were not probed individually.
- Expired-invitation and revoked-invitation paths were not tested over HTTP.
- `staff_set_order_status(..., 'refunded')` (finance.refund) and the refunds table were not tested.

## Unit and HTTP tests added 2026-12-11 (MASTER_TASKS "Test requests")

| File | Covers | Result |
| --- | --- | --- |
| `tests/unit/media-rules.test.ts` | bucket allow-list, MIME allow-list per bucket, 20 MB limit (boundary and +1 byte), invalid sizes, `objectPath` built from server id + MIME extension only, UTC, no traversal | PASS; 4 regression tests for QA-UNIT-01 (fixed) |
| `tests/unit/placeholder.test.ts` | `isPlaceholderText` / `publicText` bracket rule, null/empty, trimming | PASS |
| `tests/unit/admin-export-route.test.ts` | `GET /admin/export/[resource]` with `checkStaff`, server client and `audit` mocked: 404 before auth, 401/403 (forbidden, mfa_required)/503/500, permission per resource, column allow-list (no message body), CSV formula-injection escaping (`= + - @ \t \r`), quoting, headers, audit entry with row count and none on failure; fails closed with 503 `audit_unavailable` and no CSV when the audit write fails | PASS |
| `tests/e2e/admin-export.spec.ts` | the same route over real HTTP on the dev server (demo mode): 404 JSON for non-exportable resources; 503 `not_configured` with no CSV or `Content-Disposition` for exportable ones | PASS (chromium + mobile) |

**Bug QA-UNIT-01 (Low), FIXED by the lead (`Object.hasOwn`); the former `test.fails` cases are now normal regression tests:** `src/lib/admin/media-rules.ts:17` checked `bucket in mediaBuckets`, which is also true for `Object.prototype` keys (`__proto__`, `constructor`, `toString`, `hasOwnProperty`). `validateUpload` then threw `TypeError: Cannot read properties of undefined (reading 'includes')` instead of returning `{ ok: false }`. `requestUpload` (`src/app/admin/media/actions.ts:15,19`) validates `bucket` only as `z.string().max(40)`, so a `media.manage` user can make the server action throw. That breaks the ActionResult contract. It is not a bypass: nothing is accepted. The fix uses `Object.hasOwn(mediaBuckets, bucket)` (verified at `src/lib/admin/media-rules.ts:17`). The `FIXED (QA-UNIT-01)` tests in `tests/unit/media-rules.test.ts` guard against regression.

Not covered: 401/403 for the export route over **real** HTTP. That needs a Supabase-backed dev server with a staff session, and the running server is in demo mode. `saveSetting` partial-object merge (`src/app/admin/actions.ts:218`) is not yet tested.

Commands (2026-12-11, after `supabase db reset`):

```
npx vitest run                                   exit 0  Test Files 17 passed (17); Tests 371 passed | 4 expected fail (375)
npx vitest run (after QA-UNIT-01 + export fail-closed fixes)  exit 0  Test Files 17 passed (17); Tests 376 passed (376)
npm run test:integration                         exit 0  Test Files 2 passed (2); Tests 256 passed (256)
psql ... -f supabase/tests/rls_test.sql (fresh)  exit 0  162 PASS, ALL RLS TESTS PASSED
npx playwright test --trace off                  exit 0  74 passed, 2 skipped (demo-mode skips)
npx tsc --noEmit                                 exit 0
npx eslint tests                                 exit 0
```

### formatDate regression tests (2026-12-11)

`tests/unit/format-date.test.ts` has 11 tests:
- date-only values are formatted in UTC: `2026-01-01` → `Jan 1, 2026`, `2025-06-01` → `Jun 1, 2025`, `2026-12-31` → `Dec 31, 2026`;
- `2026-12-11T02:00:00Z` → `Dec 10, 2026`, shown in Curaçao time;
- invalid strings → `""`;
- locale `pap` uses `nl` formatting;
- caller `opts`, including an explicit `timeZone`, cannot override the time-zone rule.

The file also passes with the process `TZ` set to `Pacific/Kiritimati`, `America/Los_Angeles` and `Pacific/Pago_Pago` (11 passed each).

```
npx vitest run    exit 0  Test Files 18 passed (18); Tests 387 passed (387)
npx eslint tests  exit 0
```

Observations, not pinned as tests because the result depends on the host time zone:
- `" 2026-01-01 "` (padded): `src/lib/utils.ts:42` tests the date-only pattern against the trimmed value, but `src/lib/utils.ts:37` parses the untrimmed string, which V8 reads as local time. Output: `Jan 1, 2026` with TZ=UTC or America/Curacao, `Dec 31, 2025` with TZ=Asia/Tokyo.
- `"2026-01-01T00:00:00"` (no offset) is parsed as host-local time. Output: `Dec 31, 2025` with TZ=UTC, `Jan 1, 2026` with TZ=America/Curacao. A UTC server and a Curaçao browser could render different days, which risks a hydration mismatch.

#### Update: QA-DATE-01 and QA-DATE-02 fixed and pinned (2026-12-11)

`tests/unit/format-date.test.ts` now has 37 tests. New pinned cases:
- padded date-only input → `Jan 1, 2026`;
- timestamps without an offset are read as Curaçao local time (`2026-01-01T00:00:00` → `Jan 1, 2026`; equal to `T04:00:00Z`; no DST);
- explicit offsets are still honoured;
- impossible date-only values → `""` (`2026-02-30`, `2026-13-01`, `2026-00-10`, `2026-02-29`, `2026-04-31`, `2026-01-00`, `2026-01-32`, `1900-02-29`);
- valid edge dates: `2028-02-29`, `2000-02-29`.

Each run of the file under a different process time zone gave `Tests 33 passed | 4 expected fail (37)`:

```
TZ=UTC                 33 passed | 4 expected fail (37)
TZ=America/Curacao     33 passed | 4 expected fail (37)
TZ=Asia/Tokyo          33 passed | 4 expected fail (37)
TZ=Pacific/Pago_Pago   33 passed | 4 expected fail (37)
TZ=Pacific/Kiritimati  33 passed | 4 expected fail (37)
npx vitest run         exit 0  Test Files 18 passed (18); Tests 409 passed | 4 expected fail (413)
npx eslint tests       exit 0
```

Remaining bugs, pinned as `test.fails` because they are deterministic in every TZ:
- **QA-DATE-03 (Low):** the impossible-date check (`src/lib/utils.ts:49`) covers only date-only values. `2026-02-30T10:00:00`, `2026-02-30T10:00:00Z` and `2026-04-31T12:00:00-04:00` roll over (for example to `Mar 2, 2026`).
- **QA-DATE-04 (Low):** `Date.UTC` maps years 0–99 to 1900–1999 (`src/lib/utils.ts:45`), so `0099-01-01` → `Jan 1, 1999`.

Not pinned, because the result still depends on the host TZ (probe output, UTC / America/Curacao / Asia/Tokyo):
- **QA-DATE-05 (Low):** non-ISO shapes fall through to `new Date(value)`, which reads them as host-local time:
  - `2026-01-01 10:00` (space separator) → `Jan 1, 2026` / `Jan 1, 2026` / `Dec 31, 2025`;
  - `2026-01-01t00:00:00` (lowercase `t`) → `Dec 31, 2025` / `Jan 1, 2026` / `Dec 31, 2025`;
  - `2026-1-1` → `Dec 31, 2025` / `Jan 1, 2026` / `Dec 31, 2025`.

  Fix options: reject anything that is not strict ISO-8601, or normalise these forms first.

#### Update: strict ISO-8601 policy pinned; QA-DATE-03/04/05 fixed (2026-12-11)

The former `test.fails` cases for QA-DATE-03 and QA-DATE-04 are now normal `FIXED` tests that expect `""`. The policy pinned in `tests/unit/format-date.test.ts` (76 tests):
- accepted shape: `YYYY-MM-DD[THH:MM[:SS[.1-9 digits]]][Z|±HH:MM]`;
- the calendar date is validated for timestamps too;
- years below 1000 give `""`; `1000-01-01` is the lowest accepted value;
- hour above 23, minute above 59 or second above 59 gives `""`;
- 19 non-ISO shapes give `""`, including `2026-01-01 10:00`, `2026-01-01t00:00:00` and `2026-1-1`;
- Supabase `timestamptz` values such as `2026-12-11T10:00:00.123456+00:00` → `Dec 11, 2026` (`06:00` Curaçao time).

```
TZ=UTC | America/Curacao | Asia/Tokyo | Pacific/Pago_Pago | Pacific/Kiritimati:  Tests 76 passed (76) each
npx vitest run    exit 0  Test Files 18 passed (18); Tests 452 passed (452)
npx eslint tests  exit 0
```

Probe, not pinned because the policy is silent on it: out-of-range offsets (`+25:00`, `+05:60`, `+99:99`) give `""` because V8 rejects them. `-00:00` and `+23:59` are accepted. The results were the same with TZ=UTC and TZ=Asia/Tokyo.

## WP2a foundations: unit tests (2026-12-11)

Recorded by the qa-engineer. **Unit tests only.** Integration tests and `supabase db reset` were deliberately not run because the database-architect was changing the local stack at the same time. All dependencies are mocked: Supabase clients, `fetch`, auth, audit and `next/cache`. Every env value in a fixture is an obviously fake string. No binary fixtures were added; byte signatures are built inside the tests.

| File | Covers |
| --- | --- |
| `tests/unit/log.test.ts` | `redact` (nested objects and arrays, cycles, depth/array/string caps, Errors, Maps), `isSensitiveKey`, `maskEmails`, JSON-line output, debug suppressed in production, `runWithRequestId` / `currentRequestId`, `sanitizeRequestId` |
| `tests/unit/errors.test.ts` | `AppError`, `isPermissionError`, `toActionResult` (public message, `PERMISSION_MESSAGE`, `GENERIC_MESSAGE` without leaks, `redirect()` / `notFound()` re-thrown) |
| `tests/unit/http-response-query.test.ts` | `ok`/`fail` envelope and `no-store`, `withRoute` (500 `internal_error` with no stack, `AppError` mapping, `x-request-id`, query string not logged, control flow re-thrown), `listQuerySchema`, `escapeIlike` (including PostgREST `.or()` injection strings), `rangeFor` |
| `tests/unit/env-server.test.ts` | `isProductionEnv`; every fatal production rule; boundaries; dev gives warnings only; problems and `describeEnvProblems` never contain a value |
| `tests/unit/instrumentation.test.ts` | `register()` throws in production with names only, warns in dev, no-op on edge; `onRequestError` drops the query string, cookies, the authorization header and emails |
| `tests/unit/file-signature.test.ts` | `detectSignature` for all 12 MIME types plus rejects, `looksLikeMarkup`, `signatureMatches`, `sniffStorageObject` (bucket and path guards, SSRF origin guard, Range / no-redirect / no-store, 64-byte read cap, error paths) |
| `tests/unit/email-templates.test.ts` | All 15 templates: render, HTML escaping, `safeUrl`, one-line subjects, no remote resources, SEC-11 no-echo, unchanged wording |
| `tests/unit/email-deliver.test.ts` | `deliver()`: Idempotency-Key, fixed error codes for non-2xx, throw and timeout, not configured, render failure, masked delivery log |
| `tests/unit/settings-fail-closed.test.ts` | `failClosedSettings`, and `getSiteSettings` falling back to it on a read error or a missing client |
| `tests/unit/content-repo.test.ts` | `ContentUnavailableError` for all 12 readers, no `file_path` in any select, explicit columns on releases/beats/products, demo mode unchanged |
| `tests/unit/password-max.test.ts` | Password length: 72 accepted, 73 rejected (login, register, new password) |
| `tests/unit/media-register-upload.test.ts` | `registerUpload`: a signature mismatch or sniff failure removes the object (no row), a match inserts `media_assets`, input/permission/MIME guards |
| `tests/unit/sitemap.test.ts` | Static URLs survive `ContentUnavailableError`; private routes never listed; other errors propagate |
| `tests/unit/health-route.test.ts` | Liveness 200; `deep` without a token, with a wrong token or with a bad `deep` value gives 404; DB failure gives 503 with codes only; env problems by name only |

### Commands and results

```
$ npx vitest run            # exit 0 (run twice, identical)
 Test Files  32 passed (32)
      Tests  995 passed | 5 expected fail (1000)
$ npx eslint tests          # exit 0, no output
$ npx tsc --noEmit          # exit 0, no output
```

Before this work the baseline was 18 files and 452 tests. The 5 "expected fail" entries are `test.fails("BUG: …")` pins. Each one starts failing (turns red) once its bug is fixed, and the pin is then turned into a normal test.

### Bugs pinned

| ID | Severity | Location | Finding |
| --- | --- | --- | --- |
| QA-SIG-1 | Low | `src/lib/security/file-signature.ts` (`looksLikeMarkup` / MP3 frame-sync branch) | UTF-16LE BOM (`FF FE`) + space + `<svg …>` is detected as `audio/mpeg`. A markup file declared `audio/mpeg` passes `registerUpload` into `public-media`. |
| QA-LOG-1 | Low | `src/lib/log.ts` `EMAIL_IN_TEXT` | `jane.o'brien@example.com` becomes `jane.o'b***@example.com`. The app's own `z.email()` accepts `'`. |
| QA-LOG-2 | Low | `src/lib/log.ts` `isSensitiveKey` | `x-forwarded-for` is not redacted, although `x-real-ip` is. |
| QA-PW-1 | Low | `src/lib/validation/schemas.ts:120,124` | The 72 limit counts characters, but bcrypt limits bytes. 72 characters of `é` (141 bytes) passes validation. |
| QA-MAIL-1 | Informational | `src/lib/email/index.ts` `postEmail` | A 2xx response with a non-JSON body is reported as `sent:false` / `send_failed`. |

`docs/SECURITY_TEST_RESULTS.md` was not changed in this task.
