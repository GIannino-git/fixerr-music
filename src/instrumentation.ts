import type { Instrumentation } from "next";

/**
 * Startup checks and server error reporting (IMPLEMENTATION_PLAN §2 "Environment" and "Logging").
 *
 * register(): validates the server environment once per server instance (Node.js runtime).
 * In production any fatal problem stops the server from starting; elsewhere problems are
 * logged as warnings. Only variable names are logged, never values.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { validateServerEnv, describeEnvProblems, isProductionEnv } = await import("@/lib/env.server");
  const { log } = await import("@/lib/log");
  const problems = validateServerEnv();
  if (problems.length === 0) {
    log.info("startup", "environment_ok");
    return;
  }
  const fatal = problems.filter((p) => p.fatal);
  if (isProductionEnv() && fatal.length > 0) {
    log.error("startup", "environment_invalid", { problems: fatal.map((p) => `${p.key}:${p.code}`) });
    throw new Error(`Refusing to start: unsafe or missing server environment (${describeEnvProblems(fatal)}). See docs/deployment.`);
  }
  log.warn("startup", "environment_warnings", { problems: problems.map((p) => `${p.key}:${p.code}`) });
}

/**
 * Server errors (render, route handler, server action, proxy). Logs the path without the
 * query string, the digest and the request ID; never bodies or other headers.
 * TODO(WP1): also call recordAppError() from src/lib/system/errors.ts once `app_errors` exists.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { log, sanitizeRequestId } = await import("@/lib/log");
  const header = request.headers["x-request-id"];
  const requestId = sanitizeRequestId(Array.isArray(header) ? header[0] : header);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  log.error("request", "unhandled_error", {
    path: request.path.split("?")[0],
    method: request.method,
    requestId,
    digest,
    routePath: context.routePath,
    routeType: context.routeType,
    // name + email-masked message only (redact() turns Errors into { name, message, code? }).
    error: err instanceof Error ? { name: err.name, message: err.message } : String(err).slice(0, 200),
  });
};
