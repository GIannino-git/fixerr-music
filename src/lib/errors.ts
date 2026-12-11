import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { log } from "@/lib/log";

/**
 * An error that is safe to show. `publicMessage` is written for visitors/staff;
 * `code` is a stable machine code (snake_case) for logs and route responses;
 * `status` is the HTTP status a route handler should answer with.
 * Internal details belong in `cause`, which is logged but never shown.
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly publicMessage: string;

  constructor(code: string, status: number, publicMessage: string, options?: { cause?: unknown }) {
    super(`${code}: ${publicMessage}`, options);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

export const PERMISSION_MESSAGE = "You don't have permission to do that.";
export const GENERIC_MESSAGE = "Something went wrong. Please try again later.";

/**
 * True for `ForbiddenError` from src/lib/auth.ts (matched by name so this module does
 * not import the session layer) and for database permission errors (42501).
 */
export function isPermissionError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { name?: unknown; message?: unknown; code?: unknown };
  if (err.name === "ForbiddenError") return true;
  if (typeof err.message === "string" && /^forbidden(:|$)/.test(err.message)) return true;
  return err.code === "42501";
}

/**
 * Convert anything thrown inside a server action into an `ActionResult`.
 * Next.js control-flow errors (redirect, notFound, …) are re-thrown untouched.
 */
export function toActionResult(e: unknown, scope = "action"): ActionResult<never> {
  unstable_rethrow(e);
  if (e instanceof AppError) {
    if (e.status >= 500) log.error(scope, e.code, { status: e.status, cause: e.cause });
    return { ok: false, message: e.publicMessage };
  }
  if (isPermissionError(e)) {
    log.warn(scope, "permission_denied", { reason: (e as { reason?: unknown }).reason });
    return { ok: false, message: PERMISSION_MESSAGE };
  }
  log.error(scope, "unhandled_error", { error: e });
  return { ok: false, message: GENERIC_MESSAGE };
}
