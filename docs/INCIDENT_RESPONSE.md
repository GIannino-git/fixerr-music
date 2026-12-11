# Incident response and break-glass runbook

Status: draft for owner review, 11 December 2026. Contacts marked `[…]` are placeholders; the owner must fill them in. Nobody should act on an unfilled placeholder.

## 1. Who does what

| Role | Person | Contact |
|---|---|---|
| Incident lead (decides, approves outbound messages) | [owner to name] | [phone, out-of-band] |
| Technical responder | [owner to name] | [phone] |
| Legal / privacy contact (Curaçao) | [owner to name] | [phone] |

Hosting, Supabase and DNS account owners must be named people with MFA on those accounts. Shared logins are not allowed.

## 2. Severity

| Level | Examples | Response |
|---|---|---|
| SEV-1 | Customer data exposed; staff account taken over; payment status manipulated; site defaced | Start now. Contain first. Owner informed within 1 hour |
| SEV-2 | One admin locked out; webhook failing; suspected abuse of a form | Same day |
| SEV-3 | Rate limit triggered by a crawler; single failed login burst | Next working day; note in log |

## 3. First steps (any severity)

1. **Record, don't delete.** Note the time (AST, UTC−4), what was seen and who saw it. Do not delete logs, rows, accounts or files. Deleting anything needs the owner's explicit approval.
2. **Contain** with the least destructive control that works:
   - Suspend the affected account from Admin → Users. This sets the status to `suspended`, RLS denies its data, and Supabase Auth bans it so its sessions cannot refresh.
   - Turn commercial modules off from Admin → Settings → Modules (`livePayments`, `paidMembership`, shop). This needs `settings.manage` and an MFA step-up.
   - Rotate a leaked secret in the hosting provider's environment settings, then redeploy. Secrets are never stored in the repository.
3. **Investigate** using Admin → Security log (needs `security.view`). Audit entries are append-only (DB trigger; RLS tests T129, T130, T223), and the IP is stored only as a salted hash.
4. **Recover**, then write a short post-incident note: timeline, cause, fix and follow-ups.

## 4. Break-glass: no Super Administrator can sign in

The database refuses to remove, suspend, delete or anonymise the **last** active Super Administrator. This is the `guard_last_super_admin` trigger, tested by RLS T140–T143.

Known behaviour (QA-INT-01): deleting that user through the Supabase Auth admin API or the dashboard returns **HTTP 500** ("Database error deleting user"). That is the trigger working, not an outage. Add a second Super Administrator first, then remove the old one.

Recovery, in order of preference:

1. **Lost authenticator:**
   - Verify the person's identity out of band, by video call or in person, never by email alone.
   - A Supabase project owner removes the person's MFA factor in the Supabase dashboard (Authentication → Users → user → factors).
   - The person signs in and enrols a new factor at once.
2. **Account compromised or the person has left:**
   - Create a new verified account for the replacement person.
   - Run `node scripts/provision-admin.mjs grant <email> --force` from a trusted machine, with the service key supplied through the environment (see docs/ADMIN_SETUP.md).
   - The grant is logged with `forced: true`.
   - Then suspend the old account from Admin → Users.
3. **Afterwards:** review the security log for the whole period; confirm at least **two** Super Administrators exist, each with MFA; record the event.

Prevention: keep two Super Administrators who use separate authenticator devices.

## 5. Specific playbooks

- **Suspected payment manipulation:**
  - Order payment status changes only through `set_order_payment_status`, which runs as one transaction with a transition table, amount checks and an idempotent provider event ID.
  - Compare the order's payment rows with the bank statement before changing anything.
  - Only a Super Administrator or Finance Manager can mark an order paid or refunded, and a refund needs an MFA step-up.
- **Personal data exposure:**
  - Contain first.
  - The owner and the legal contact decide on notification under Curaçao's data-protection law (Landsverordening bescherming persoonsgegevens). That notification decision is the owner's, not the technical team's.
  - No outbound message goes out without the owner's approval.
- **Form spam or abuse:**
  - Rate limits apply per IP hash and per email.
  - If abuse persists, switch the affected form off. CAPTCHA (Turnstile) is not yet configured; it needs an owner-approved site key.
- **Leaked staff export:** every CSV export is audit-logged (`data.exported`), and the export refuses to run if the log cannot be written. Use the log to identify the account and time.

## 6. Not yet in place (UNKNOWN / to decide before launch)

- Monitoring and alerting provider (uptime, error rate).
- Production backup schedule and off-site location (see docs/DATABASE_BACKUP_RESTORE.md).
- Named contacts in section 1.
