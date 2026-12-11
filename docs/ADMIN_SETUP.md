# Admin setup: first Super Administrator

There are no default accounts and no default passwords. The first Super Administrator is created once, from a trusted computer, with `scripts/provision-admin.mjs`. Everyone else is invited from the admin portal.

## Before you start

- The database migrations are applied (`supabase db push` to the target project, after a backup and approval; see `docs/DATABASE_BACKUP_RESTORE.md`).
- Supabase Auth can send email: either SMTP is configured, or the project's built-in sender is used for testing only.
- On the trusted computer, `.env.local` (never committed) contains:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `NEXT_PUBLIC_SITE_URL`
- The service-role key bypasses all row-level security. Do not paste it into chat, tickets, CI logs or agent prompts.

## Steps

1. **Invite.** The script asks you to type the email again before it does anything.
   ```bash
   node --env-file=.env.local scripts/provision-admin.mjs invite owner@example.com
   ```
2. **The owner opens the invitation email** and sets their own password. This also verifies the email address.
3. **Grant the role.** The database function `provision_super_admin` refuses if:
   - the email is unverified,
   - the account is suspended, or
   - an active Super Administrator already exists.
   Each grant is written to the audit log as `role.provisioned`.
   ```bash
   node --env-file=.env.local scripts/provision-admin.mjs grant owner@example.com
   ```
4. **Two-factor.** The owner signs in, opens **Account → Security**, enrols an authenticator app, signs in again with the code, and opens `/admin`. Staff pages stay locked until the session is at AAL2.

## Adding more staff

Go to **Admin → Staff invitations**. You need `admins.manage` and an authenticator code entered in the last 10 minutes.

| You are | You can invite |
| --- | --- |
| Super Administrator | Any staff role |
| Administrator | Content Manager, Booking Manager or Store Manager |

How an invitation works:

- The link expires after 72 hours.
- Only a SHA-256 hash of the token is stored.
- The invitee must sign in with the invited email and have two-factor on before they can accept.
- If the email could not be sent, the portal says so and shows the one-time link so it can be passed on securely. You can also revoke the invitation.

## Rules enforced by both the app and the database

- Public registration only ever creates a Registered User.
- Nobody can change their own roles or account status.
- Administrators cannot manage Administrators, Super Administrators or Finance Managers.
- The last active Super Administrator cannot be revoked, suspended or deleted (database trigger).
- Suspending an account sets it to `suspended`, so RLS denies its data. It also bans the account in Supabase Auth, so existing sessions cannot refresh.

## Lost access

If no Super Administrator can sign in, for example after losing their authenticator:

1. Remove the lost MFA factor in the Supabase dashboard (Authentication → Users), after verifying the person's identity out of band.
2. Or create a new verified account and run the grant step with `--force`. This is logged as `forced: true`.
3. Review the security log afterwards.
