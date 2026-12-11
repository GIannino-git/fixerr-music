/**
 * Integration harness for the LOCAL Supabase stack only.
 *
 * - Reads keys from process.env (loaded from .env.test.local by vitest.integration.config.ts).
 *   Key values are never logged, interpolated into test names or written anywhere.
 * - Creates throwaway users (qa+<role>-<random>@example.test) through the Auth admin API and
 *   records every id so afterAll can remove exactly those users and nothing else.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { totp } from "./totp";

export type Env = { url: string; anonKey: string; serviceKey: string; dbUrl: string };

export function loadEnv(): Env {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const dbUrl = process.env.SUPABASE_DB_URL;
  const missing = Object.entries({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey, SUPABASE_DB_URL: dbUrl })
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) throw new Error(`missing env variables: ${missing.join(", ")} (load .env.test.local)`);
  const host = new URL(url!).hostname;
  if (!["127.0.0.1", "localhost"].includes(host)) {
    throw new Error("refusing to run: NEXT_PUBLIC_SUPABASE_URL is not a local address");
  }
  const dbHost = new URL(dbUrl!).hostname;
  if (!["127.0.0.1", "localhost"].includes(dbHost)) {
    throw new Error("refusing to run: SUPABASE_DB_URL is not a local address");
  }
  return { url: url!, anonKey: anonKey!, serviceKey: serviceKey!, dbUrl: dbUrl! };
}

const AUTH_OPTS = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } as const;

export const runId = randomBytes(4).toString("hex");

export type Actor = {
  label: string;
  id: string;
  email: string;
  /** client holding the live session (aal2 after mfa() for staff) */
  client: SupabaseClient;
  /** a frozen aal1 access token obtained before MFA verification (or a fresh aal1 login after enrolment) */
  aal1?: SupabaseClient;
  factorSecret?: string;
  factorId?: string;
};

export class Harness {
  readonly env: Env;
  readonly admin: SupabaseClient;
  private readonly createdUserIds: string[] = [];
  private readonly passwords = new Map<string, string>();

  constructor() {
    this.env = loadEnv();
    this.admin = createClient(this.env.url, this.env.serviceKey, { auth: AUTH_OPTS });
  }

  anon(): SupabaseClient {
    return createClient(this.env.url, this.env.anonKey, { auth: AUTH_OPTS });
  }

  /** A client bound to one fixed access token (used to keep an aal1 token alive next to the aal2 session). */
  tokenClient(accessToken: string): SupabaseClient {
    return createClient(this.env.url, this.env.anonKey, { accessToken: async () => accessToken });
  }

  trackUser(id: string): void {
    if (!this.createdUserIds.includes(id)) this.createdUserIds.push(id);
  }

  get userIds(): readonly string[] {
    return this.createdUserIds;
  }

  newEmail(role: string): string {
    return `qa+${role.toLowerCase().replace(/_/gu, "-")}-${runId}-${randomBytes(3).toString("hex")}@example.test`;
  }

  /** Creates a confirmed user through the Auth admin API and signs it in (aal1). */
  async createUser(label: string): Promise<Actor> {
    const email = this.newEmail(label);
    const password = `Qa-${randomBytes(18).toString("base64url")}9!`;
    const { data, error } = await this.admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(`createUser(${label}) failed: ${error?.message}`);
    this.trackUser(data.user.id);
    this.passwords.set(data.user.id, password);
    const client = await this.signIn(email, password);
    return { label, id: data.user.id, email, client };
  }

  async signIn(email: string, password: string): Promise<SupabaseClient> {
    const client = this.anon();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`signIn failed: ${error.status} ${error.code ?? ""} ${error.message}`);
    return client;
  }

  /** A second, independent aal1 session for an actor (password login only, no MFA step). */
  async freshAal1(actor: Actor): Promise<SupabaseClient> {
    const pw = this.passwords.get(actor.id);
    if (!pw) throw new Error("unknown actor password");
    const c = await this.signIn(actor.email, pw);
    const { data } = await c.auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.currentLevel !== "aal1") throw new Error(`expected aal1 session, got ${data?.currentLevel}`);
    return c;
  }

  /** Enrol a TOTP factor and verify it, upgrading actor.client to aal2. Keeps the pre-MFA token as actor.aal1. */
  async mfa(actor: Actor): Promise<void> {
    const { data: s } = await actor.client.auth.getSession();
    if (!s.session) throw new Error("no session");
    actor.aal1 = this.tokenClient(s.session.access_token);
    const { data: enrolled, error: e1 } = await actor.client.auth.mfa.enroll({ factorType: "totp", friendlyName: `qa-${randomBytes(3).toString("hex")}` });
    if (e1 || !enrolled) throw new Error(`mfa.enroll failed: ${e1?.status} ${e1?.code ?? ""} ${e1?.message}`);
    actor.factorId = enrolled.id;
    actor.factorSecret = enrolled.totp.secret;
    await this.verifyMfa(actor);
  }

  async verifyMfa(actor: Actor, client: SupabaseClient = actor.client): Promise<void> {
    if (!actor.factorId || !actor.factorSecret) throw new Error("actor has no factor");
    const { error } = await client.auth.mfa.challengeAndVerify({ factorId: actor.factorId, code: totp(actor.factorSecret) });
    if (error) throw new Error(`mfa.challengeAndVerify failed: ${error.status} ${error.code ?? ""} ${error.message}`);
    const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.currentLevel !== "aal2") throw new Error(`expected aal2 after verify, got ${data?.currentLevel}`);
  }

  /** psql as the local postgres superuser. Used only for fixture teardown of rows this run created. */
  psql(sql: string): string {
    return execFileSync("psql", [this.env.dbUrl, "-v", "ON_ERROR_STOP=1", "-qAtc", sql], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  }

  /** Delete every auth user created by this run. Retries once on a GoTrue request timeout (cold start). */
  async deleteCreatedUsers(): Promise<string[]> {
    const failures: string[] = [];
    for (const id of [...this.createdUserIds].reverse()) {
      let lastError: string | undefined;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const { error } = await this.admin.auth.admin.deleteUser(id);
        if (!error || error.status === 404) {
          lastError = undefined;
          break;
        }
        lastError = `${error.status} ${error.code ?? ""} ${error.message}`;
      }
      if (lastError) failures.push(`${id}: ${lastError}`);
    }
    return failures;
  }
}

export function sha256Hex(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function uuid(): string {
  return randomUUID();
}

/** UUID shape check before interpolating ids into teardown SQL. */
export function assertUuids(ids: readonly string[]): string {
  for (const id of ids) if (!/^[0-9a-f-]{36}$/u.test(id)) throw new Error("not a uuid");
  return ids.map((id) => `'${id}'`).join(",");
}
