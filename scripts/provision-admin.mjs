#!/usr/bin/env node
/**
 * One-time provisioning of the first Super Administrator.
 *
 * Run on a trusted machine (never in the browser, never in CI logs):
 *
 *   node --env-file=.env.local scripts/provision-admin.mjs invite  owner@example.com
 *   node --env-file=.env.local scripts/provision-admin.mjs grant   owner@example.com
 *
 * Step 1, "invite": sends a Supabase invitation email. The person opens it, sets their
 *         own password (no default password exists anywhere) and is asked to enrol an
 *         authenticator app.
 * Step 2, "grant": once the email is verified, grants super_admin through the
 *         database function `provision_super_admin`. It refuses if an active Super
 *         Administrator already exists, unless `--force` is passed and typed confirmation is given.
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SITE_URL in the
 * environment. Nothing secret is printed or written to disk.
 */
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, exit, argv, env } from "node:process";

const [, , command, rawEmail, ...flags] = argv;
const force = flags.includes("--force");
const email = (rawEmail ?? "").trim().toLowerCase();

function fail(message) {
  console.error(`✖ ${message}`);
  exit(1);
}

if (!["invite", "grant"].includes(command ?? "")) fail("Usage: provision-admin.mjs <invite|grant> <email> [--force]");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Enter a valid email address.");

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const siteUrl = (env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
if (!url || !serviceKey) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (use --env-file).");
if (!siteUrl) fail("NEXT_PUBLIC_SITE_URL must be set so the invitation link points at this site.");

const rl = createInterface({ input: stdin, output: stdout });
const project = new URL(url).host;
console.log(`Project: ${project}`);
console.log(`Action:  ${command} super administrator → ${email}${force ? " (FORCE: adds another super administrator)" : ""}`);
const typed = (await rl.question("Type the email address again to confirm: ")).trim().toLowerCase();
rl.close();
if (typed !== email) fail("Confirmation did not match. Nothing was changed.");

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

if (command === "invite") {
  const { error } = await supabase.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/account/reset-password`,
  });
  if (error) {
    // An existing account is fine: the person signs in (or resets their password) and you run "grant".
    if (/already|registered|exists/i.test(error.message)) {
      console.log("ℹ An account with this email already exists. Ask the person to sign in and verify their email, then run the grant step.");
      exit(0);
    }
    fail(`Invitation failed (${error.status ?? "error"}). Check that email sending is configured in Supabase Auth.`);
  }
  console.log("✔ Invitation sent. After the person has set a password, run the grant step:");
  console.log(`  node --env-file=.env.local scripts/provision-admin.mjs grant ${email}`);
  exit(0);
}

const { data: userId, error } = await supabase.rpc("provision_super_admin", { p_email: email, p_force: force });
if (error) {
  if (/super_admin_exists/.test(error.message)) fail("A Super Administrator already exists. Use the admin portal to invite more staff (or --force if access was lost).");
  if (/user_not_found_or_unverified/.test(error.message)) fail("No verified account with that email. Run the invite step and make sure the person has accepted it.");
  if (/profile_not_active/.test(error.message)) fail("That account is suspended or deleted.");
  fail(`Grant failed (${error.code ?? "error"}).`);
}
console.log(`✔ Super Administrator granted (user ${userId}). The audit log records this as role.provisioned.`);
console.log("  Next: the person signs in, enrols two-factor authentication at /account/security, then opens /admin.");
