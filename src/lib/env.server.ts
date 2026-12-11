import "server-only";
import { z } from "zod";

/**
 * Server environment validation (IMPLEMENTATION_PLAN §2 "Environment").
 * Checked once at startup by src/instrumentation.ts and on demand by /api/health?deep=1.
 *
 * Covers every `process.env.*` read under src/. Values are NEVER included in
 * problems or logs; only variable names and a fixed problem code.
 */

const optionalString = z.string().optional();
const boolString = z.enum(["true", "false"]).optional();

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).optional(),
  APP_ENV: z.enum(["development", "preview", "staging", "production", "test"]).optional(),
  VERCEL: optionalString,
  VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
  VERCEL_GIT_COMMIT_SHA: optionalString,

  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,

  CONTENT_SOURCE: z.enum(["demo", "supabase"]).optional(),
  ALLOW_MEMORY_STORE: boolString,
  RATE_LIMIT_BACKEND: z.enum(["memory", "database"]).optional(),
  ADMIN_REQUIRE_MFA: boolString,
  ALLOW_INDEXING: boolString,
  IP_HASH_SALT: optionalString,
  TRUSTED_IP_HEADER: z.string().regex(/^[A-Za-z0-9-]{1,64}$/).optional(),

  RESEND_API_KEY: optionalString,
  EMAIL_FROM: optionalString,
  CONTACT_NOTIFICATION_EMAIL: z.email().optional(),
  BOOKING_NOTIFICATION_EMAIL: z.email().optional(),

  PAYMENT_PROVIDER: z.enum(["manual", "sentoo", "paypal", "stripe"]).optional(),
  PAYMENT_WEBHOOK_SECRET: optionalString,
  MANUAL_PAYMENT_INSTRUCTIONS: optionalString,

  HEALTH_TOKEN: optionalString,
  /** Bearer secret for cron route handlers (WP2b). Optional until those routes exist. */
  CRON_SECRET: optionalString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ServerEnvKey = keyof ServerEnv;

export type EnvProblem = {
  /** Variable name(s) concerned. Never a value. */
  key: string;
  /** Stable problem code. */
  code: "missing" | "invalid" | "too_short" | "unsafe_in_production" | "requires_pair" | "not_implemented";
  /** true: refuses to start in production. false: warning only. */
  fatal: boolean;
};

type Env = Record<string, string | undefined>;

/** Production = a Vercel production deployment, or APP_ENV=production on any other host. */
export function isProductionEnv(env: Env = process.env): boolean {
  return (env.NODE_ENV === "production" && env.VERCEL_ENV === "production") || env.APP_ENV === "production";
}

/** Secrets each non-manual provider needs. Provider-specific keys are added with each adapter. */
const providerSecrets: Record<"sentoo" | "paypal" | "stripe", string[]> = {
  sentoo: ["PAYMENT_WEBHOOK_SECRET"],
  paypal: ["PAYMENT_WEBHOOK_SECRET"],
  stripe: ["PAYMENT_WEBHOOK_SECRET"],
};

const blank = (v: string | undefined) => v === undefined || v.trim() === "";

/**
 * Returns every problem found. In production the safety rules are fatal; outside
 * production the same findings are returned as warnings (fatal: false), except
 * malformed values, which are always reported.
 */
export function validateServerEnv(env: Env = process.env): EnvProblem[] {
  const prod = isProductionEnv(env);
  const problems: EnvProblem[] = [];
  const add = (key: string, code: EnvProblem["code"], fatal = prod) => {
    if (!problems.some((p) => p.key === key && p.code === code)) problems.push({ key, code, fatal });
  };

  // Format checks. Empty strings are treated as "unset" (common in .env files).
  const present: Env = {};
  for (const [k, v] of Object.entries(env)) if (!blank(v)) present[k] = v;
  const parsed = serverEnvSchema.safeParse(present);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) add(String(issue.path[0] ?? "env"), "invalid");
  }

  // Supabase: all three are needed for a real deployment.
  for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (blank(env[key])) add(key, "missing");
  }
  if (blank(env.NEXT_PUBLIC_SITE_URL)) add("NEXT_PUBLIC_SITE_URL", "missing");
  if (blank(env.IP_HASH_SALT)) add("IP_HASH_SALT", "missing");
  else if ((env.IP_HASH_SALT ?? "").length < 16) add("IP_HASH_SALT", "too_short");

  // Unsafe development switches.
  if (prod && env.CONTENT_SOURCE !== "supabase") add("CONTENT_SOURCE", blank(env.CONTENT_SOURCE) ? "missing" : "unsafe_in_production");
  if (env.ALLOW_MEMORY_STORE === "true") add("ALLOW_MEMORY_STORE", "unsafe_in_production");
  if (env.RATE_LIMIT_BACKEND === "memory") add("RATE_LIMIT_BACKEND", "unsafe_in_production");
  if (env.ADMIN_REQUIRE_MFA === "false") add("ADMIN_REQUIRE_MFA", "unsafe_in_production");

  // Email: both or neither.
  if (blank(env.RESEND_API_KEY) !== blank(env.EMAIL_FROM)) add("RESEND_API_KEY,EMAIL_FROM", "requires_pair");

  // Payments: anything other than manual needs its secrets.
  const provider = env.PAYMENT_PROVIDER ?? "manual";
  if (provider !== "manual" && provider in providerSecrets) {
    for (const key of providerSecrets[provider as keyof typeof providerSecrets]) {
      if (blank(env[key])) add(key, "missing");
      else if (key === "PAYMENT_WEBHOOK_SECRET" && (env[key] ?? "").length < 32) add(key, "too_short");
    }
    // The adapters are stubs until a provider is contracted; the app falls back to manual.
    add("PAYMENT_PROVIDER", "not_implemented", false);
  }

  // Optional, but weak if set.
  if (!blank(env.HEALTH_TOKEN) && (env.HEALTH_TOKEN ?? "").length < 24) add("HEALTH_TOKEN", "too_short");
  if (!blank(env.CRON_SECRET) && (env.CRON_SECRET ?? "").length < 32) add("CRON_SECRET", "too_short");

  return problems;
}

/** Human-readable, value-free summary for logs: `IP_HASH_SALT:too_short, …`. */
export function describeEnvProblems(problems: EnvProblem[]): string {
  return problems.map((p) => `${p.key}:${p.code}`).join(", ");
}
