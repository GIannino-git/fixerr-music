import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { AppError } from "@/lib/errors";
import { log, runWithRequestId, sanitizeRequestId } from "@/lib/log";

/**
 * Route handler response envelope (IMPLEMENTATION_PLAN §2 "Response shape"):
 *   { ok: true, data }  |  { ok: false, error: { code, message? } }
 * Every response is `Cache-Control: no-store`.
 */
export type RouteSuccess<T> = { ok: true; data: T };
export type RouteFailure = { ok: false; error: { code: string; message?: string } };
export type RouteBody<T> = RouteSuccess<T> | RouteFailure;

function withNoStore(init?: ResponseInit): ResponseInit {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");
  return { ...init, headers };
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<RouteSuccess<T>> {
  return NextResponse.json({ ok: true as const, data }, withNoStore({ status: 200, ...init }));
}

/** `message` must be public-safe text. Never pass error.message from a library or the database. */
export function fail(code: string, status: number, message?: string): NextResponse<RouteFailure> {
  const error: RouteFailure["error"] = message ? { code, message } : { code };
  return NextResponse.json({ ok: false as const, error }, withNoStore({ status }));
}

export const REQUEST_ID_HEADER = "x-request-id";

function setRequestId(res: Response, requestId: string): Response {
  try {
    res.headers.set(REQUEST_ID_HEADER, requestId);
    return res;
  } catch {
    // Immutable headers (e.g. Response.redirect): copy into a new Response.
    const headers = new Headers(res.headers);
    headers.set(REQUEST_ID_HEADER, requestId);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
}

/**
 * Wrap a route handler:
 * - binds a request ID (incoming `x-request-id` when well-formed, else a new UUID) for log lines;
 * - adds `x-request-id` to the response;
 * - an `AppError` becomes `fail(code, status, publicMessage)`;
 * - anything else is logged and answered with `fail("internal_error", 500)`.
 * Next.js control-flow errors (notFound, redirect) are re-thrown.
 */
export function withRoute<Ctx = unknown, Req extends Request = Request>(
  handler: (req: Req, ctx: Ctx) => Promise<Response> | Response,
  opts: { scope?: string } = {},
): (req: Req, ctx: Ctx) => Promise<Response> {
  const scope = opts.scope ?? "route";
  return async (req: Req, ctx: Ctx) => {
    const requestId = sanitizeRequestId(req.headers.get(REQUEST_ID_HEADER)) ?? crypto.randomUUID();
    return runWithRequestId(requestId, async () => {
      let res: Response;
      try {
        res = await handler(req, ctx);
      } catch (e) {
        unstable_rethrow(e);
        const path = safePath(req.url);
        if (e instanceof AppError) {
          if (e.status >= 500) log.error(scope, e.code, { path, status: e.status, cause: e.cause });
          res = fail(e.code, e.status, e.publicMessage);
        } else {
          log.error(scope, "unhandled_error", { path, method: req.method, error: e });
          res = fail("internal_error", 500);
        }
      }
      return setRequestId(res, requestId);
    });
  };
}

/** Pathname only: query strings can carry tokens. */
function safePath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}
