/**
 * src/lib/env.server.ts: validateServerEnv / isProductionEnv / describeEnvProblems.
 * Every env object here is passed explicitly; process.env is not read.
 * All "secret" values are obviously fake test strings.
 */
import { describe, expect, test } from "vitest";
import { describeEnvProblems, isProductionEnv, validateServerEnv, type EnvProblem } from "@/lib/env.server";

type Env = Record<string, string | undefined>;

const FAKE = "FAKE-TEST-SECRET-zz9-do-not-log";

/** A complete, valid production environment (Vercel production). */
const good: Env = {
  NODE_ENV: "production",
  VERCEL_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: `${FAKE}-anon`,
  SUPABASE_SERVICE_ROLE_KEY: `${FAKE}-service`,
  IP_HASH_SALT: `${FAKE}-salt-0123456789`,
  NEXT_PUBLIC_SITE_URL: "https://fixerr.example",
  CONTENT_SOURCE: "supabase",
};

const fatalKeys = (env: Env) => validateServerEnv(env).filter((p) => p.fatal).map((p) => `${p.key}:${p.code}`);

describe("isProductionEnv", () => {
  test.each([
    [{ NODE_ENV: "production", VERCEL_ENV: "production" }, true],
    [{ APP_ENV: "production" }, true],
    [{ NODE_ENV: "development", APP_ENV: "production" }, true],
    [{ NODE_ENV: "production", VERCEL_ENV: "preview" }, false],
    [{ NODE_ENV: "production" }, false],
    [{ NODE_ENV: "development" }, false],
    [{}, false],
  ])("%j -> %s", (env, expected) => {
    expect(isProductionEnv(env as Env)).toBe(expected);
  });
});

describe("validateServerEnv: production", () => {
  test("a complete production env has no fatal problems", () => {
    expect(fatalKeys(good)).toEqual([]);
  });

  test("APP_ENV=production on a non-Vercel host also counts as production", () => {
    const { VERCEL_ENV, NODE_ENV, ...rest } = good;
    void VERCEL_ENV; void NODE_ENV;
    expect(fatalKeys({ ...rest, APP_ENV: "production" })).toEqual([]);
    expect(fatalKeys({ ...rest, APP_ENV: "production", CONTENT_SOURCE: "demo" })).toEqual(["CONTENT_SOURCE:unsafe_in_production"]);
  });

  test.each<[string, Env, string]>([
    ["missing Supabase URL", { NEXT_PUBLIC_SUPABASE_URL: undefined }, "NEXT_PUBLIC_SUPABASE_URL:missing"],
    ["missing anon key", { NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined }, "NEXT_PUBLIC_SUPABASE_ANON_KEY:missing"],
    ["missing service-role key", { SUPABASE_SERVICE_ROLE_KEY: "" }, "SUPABASE_SERVICE_ROLE_KEY:missing"],
    ["whitespace-only service-role key", { SUPABASE_SERVICE_ROLE_KEY: "   " }, "SUPABASE_SERVICE_ROLE_KEY:missing"],
    ["missing IP_HASH_SALT", { IP_HASH_SALT: undefined }, "IP_HASH_SALT:missing"],
    ["short IP_HASH_SALT (15 chars)", { IP_HASH_SALT: "x".repeat(15) }, "IP_HASH_SALT:too_short"],
    ["missing site URL", { NEXT_PUBLIC_SITE_URL: undefined }, "NEXT_PUBLIC_SITE_URL:missing"],
    ["malformed site URL", { NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" }, "NEXT_PUBLIC_SITE_URL:invalid"],
    ["CONTENT_SOURCE=demo", { CONTENT_SOURCE: "demo" }, "CONTENT_SOURCE:unsafe_in_production"],
    ["CONTENT_SOURCE unset", { CONTENT_SOURCE: undefined }, "CONTENT_SOURCE:missing"],
    ["ALLOW_MEMORY_STORE=true", { ALLOW_MEMORY_STORE: "true" }, "ALLOW_MEMORY_STORE:unsafe_in_production"],
    ["RATE_LIMIT_BACKEND=memory", { RATE_LIMIT_BACKEND: "memory" }, "RATE_LIMIT_BACKEND:unsafe_in_production"],
    ["ADMIN_REQUIRE_MFA=false", { ADMIN_REQUIRE_MFA: "false" }, "ADMIN_REQUIRE_MFA:unsafe_in_production"],
    ["RESEND_API_KEY without EMAIL_FROM", { RESEND_API_KEY: `${FAKE}-resend` }, "RESEND_API_KEY,EMAIL_FROM:requires_pair"],
    ["EMAIL_FROM without RESEND_API_KEY", { EMAIL_FROM: "FIXERR <noreply@fixerr.example>" }, "RESEND_API_KEY,EMAIL_FROM:requires_pair"],
    ["sentoo without webhook secret", { PAYMENT_PROVIDER: "sentoo" }, "PAYMENT_WEBHOOK_SECRET:missing"],
    ["paypal without webhook secret", { PAYMENT_PROVIDER: "paypal" }, "PAYMENT_WEBHOOK_SECRET:missing"],
    ["stripe without webhook secret", { PAYMENT_PROVIDER: "stripe" }, "PAYMENT_WEBHOOK_SECRET:missing"],
    ["sentoo with a short webhook secret", { PAYMENT_PROVIDER: "sentoo", PAYMENT_WEBHOOK_SECRET: "x".repeat(31) }, "PAYMENT_WEBHOOK_SECRET:too_short"],
    ["unknown payment provider", { PAYMENT_PROVIDER: "bitcoin" }, "PAYMENT_PROVIDER:invalid"],
    ["short CRON_SECRET (31 chars)", { CRON_SECRET: "c".repeat(31) }, "CRON_SECRET:too_short"],
    ["short HEALTH_TOKEN (23 chars)", { HEALTH_TOKEN: "h".repeat(23) }, "HEALTH_TOKEN:too_short"],
  ])("fatal: %s", (_name, patch, expected) => {
    expect(fatalKeys({ ...good, ...patch })).toContain(expected);
  });

  test("boundary values are accepted", () => {
    expect(fatalKeys({ ...good, IP_HASH_SALT: "x".repeat(16), CRON_SECRET: "c".repeat(32), HEALTH_TOKEN: "h".repeat(24) })).toEqual([]);
    expect(fatalKeys({ ...good, RESEND_API_KEY: `${FAKE}-resend`, EMAIL_FROM: "noreply@fixerr.example" })).toEqual([]);
    expect(fatalKeys({ ...good, PAYMENT_PROVIDER: "manual" })).toEqual([]);
    expect(fatalKeys({ ...good, ALLOW_MEMORY_STORE: "false", RATE_LIMIT_BACKEND: "database", ADMIN_REQUIRE_MFA: "true" })).toEqual([]);
  });

  test("a non-manual provider with a long secret is only a non-fatal not_implemented warning", () => {
    const probs = validateServerEnv({ ...good, PAYMENT_PROVIDER: "sentoo", PAYMENT_WEBHOOK_SECRET: "w".repeat(32) });
    expect(probs).toEqual([{ key: "PAYMENT_PROVIDER", code: "not_implemented", fatal: false }]);
  });

  test("each problem is reported once", () => {
    const probs = validateServerEnv({ ...good, RESEND_API_KEY: "k" });
    expect(probs.filter((p) => p.key === "RESEND_API_KEY,EMAIL_FROM")).toHaveLength(1);
  });
});

describe("validateServerEnv: development", () => {
  test("the same unsafe settings are warnings only", () => {
    const dev: Env = {
      NODE_ENV: "development",
      CONTENT_SOURCE: "demo",
      ALLOW_MEMORY_STORE: "true",
      RATE_LIMIT_BACKEND: "memory",
      ADMIN_REQUIRE_MFA: "false",
      RESEND_API_KEY: "k",
      PAYMENT_PROVIDER: "sentoo",
      IP_HASH_SALT: "short",
      CRON_SECRET: "short",
      NEXT_PUBLIC_SITE_URL: "not a url",
    };
    const probs = validateServerEnv(dev);
    expect(probs.length).toBeGreaterThan(5);
    expect(probs.every((p) => !p.fatal)).toBe(true);
    const keys = probs.map((p) => `${p.key}:${p.code}`);
    expect(keys).toEqual(expect.arrayContaining([
      "ALLOW_MEMORY_STORE:unsafe_in_production",
      "RATE_LIMIT_BACKEND:unsafe_in_production",
      "ADMIN_REQUIRE_MFA:unsafe_in_production",
      "IP_HASH_SALT:too_short",
      "NEXT_PUBLIC_SITE_URL:invalid",
    ]));
  });

  test("an empty dev env has no fatal problems", () => {
    expect(validateServerEnv({ NODE_ENV: "development" }).some((p) => p.fatal)).toBe(false);
  });

  test("a Vercel preview deployment is not production", () => {
    expect(fatalKeys({ ...good, VERCEL_ENV: "preview", CONTENT_SOURCE: "demo" })).toEqual([]);
  });
});

describe("no values in problems or descriptions", () => {
  test("a bad env full of recognisable fake secrets never echoes a value", () => {
    const bad: Env = {
      APP_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: `not-a-url-${FAKE}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: FAKE,
      SUPABASE_SERVICE_ROLE_KEY: FAKE,
      IP_HASH_SALT: "FAKE-short",
      NEXT_PUBLIC_SITE_URL: `ftp://${FAKE}.example`,
      CONTENT_SOURCE: FAKE,
      RATE_LIMIT_BACKEND: FAKE,
      ADMIN_REQUIRE_MFA: FAKE,
      RESEND_API_KEY: FAKE,
      PAYMENT_PROVIDER: "sentoo",
      PAYMENT_WEBHOOK_SECRET: "FAKE-short-webhook",
      CRON_SECRET: "FAKE-cron",
      HEALTH_TOKEN: "FAKE-health",
      CONTACT_NOTIFICATION_EMAIL: `${FAKE}@`,
      TRUSTED_IP_HEADER: `${FAKE} bad header`,
    };
    const probs = validateServerEnv(bad);
    expect(probs.some((p) => p.fatal)).toBe(true);
    const described = describeEnvProblems(probs);
    for (const s of [JSON.stringify(probs), described]) {
      expect(s).not.toContain(FAKE);
      expect(s).not.toContain("FAKE-");
      expect(s).not.toContain("not-a-url");
      expect(s).not.toContain("ftp:");
    }
  });

  test("describeEnvProblems format is key:code, comma separated", () => {
    const probs: EnvProblem[] = [
      { key: "IP_HASH_SALT", code: "too_short", fatal: true },
      { key: "CRON_SECRET", code: "too_short", fatal: false },
    ];
    expect(describeEnvProblems(probs)).toBe("IP_HASH_SALT:too_short, CRON_SECRET:too_short");
    expect(describeEnvProblems([])).toBe("");
  });
});
