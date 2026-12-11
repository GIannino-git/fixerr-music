import { timingSafeEqual, createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, ok, withRoute } from "@/lib/http/response";
import { validateServerEnv } from "@/lib/env.server";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { isEmailConfigured } from "@/lib/email";
import { log } from "@/lib/log";

/**
 * GET /api/health          liveness: no database call, no secrets.
 * GET /api/health?deep=1   readiness: requires header `x-health-token` = HEALTH_TOKEN.
 *                          Without a valid token it answers 404, as if it did not exist.
 * Never returns hostnames, values or error text: only fixed codes.
 * Not covered by src/proxy.ts (its matcher excludes /api), so no proxy or
 * maintenance logic can block it.
 */

const version = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 40) || "dev";

/** Constant-time compare of two strings of any length (both hashed to 32 bytes first). */
function tokenMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

type Check = "ok" | "fail" | "not_configured";

async function databaseCheck(): Promise<Check> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return "not_configured";
  try {
    const { error } = await supabase.from("website_settings").select("key").limit(1).abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      log.warn("health", "database_check_failed", { code: error.code });
      return "fail";
    }
    return "ok";
  } catch (e) {
    log.warn("health", "database_check_failed", { error: e });
    return "fail";
  }
}

export const GET = withRoute(async (req: NextRequest) => {
  const deep = req.nextUrl.searchParams.get("deep");
  if (!deep) return ok({ status: "ok", version: version() });
  if (deep !== "1" || !tokenMatches(req.headers.get("x-health-token"), process.env.HEALTH_TOKEN)) {
    return fail("not_found", 404);
  }

  const problems = validateServerEnv();
  const envCheck: Check = problems.some((p) => p.fatal) ? "fail" : "ok";
  const database = await databaseCheck();
  const requested = process.env.PAYMENT_PROVIDER || "manual";
  const checks = {
    env: envCheck,
    /** Variable names and problem codes only, never values. */
    envProblems: problems.map((p) => `${p.key}:${p.code}`),
    database,
    email: isEmailConfigured() ? "configured" : "not_configured",
    payments: ["manual", "sentoo", "paypal", "stripe"].includes(requested) ? requested : "invalid",
  };
  if (envCheck !== "ok" || database !== "ok") {
    // The failure envelope carries codes only: env:<check>[problems] database:<check>.
    const envDetail = checks.envProblems.length ? `[${checks.envProblems.join(",")}]` : "";
    return fail("unhealthy", 503, `env:${envCheck}${envDetail} database:${database} email:${checks.email} payments:${checks.payments}`);
  }
  return ok({ status: "ok", version: version(), checks });
}, { scope: "health" });
