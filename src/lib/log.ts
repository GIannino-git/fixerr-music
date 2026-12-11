import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Structured JSON-line logger (D-013 / IMPLEMENTATION_PLAN §2 "Logging").
 *
 *   log.info("checkout", "order created", { orderNumber });
 *   → {"ts":"…","level":"info","scope":"checkout","msg":"order created","requestId":"…","ctx":{…}}
 *
 * - Every `ctx` passes through `redact()`: sensitive keys are replaced and
 *   email-like substrings are masked. Never pass raw request bodies or headers.
 * - `requestId` comes from the request context set by `withRoute()` /
 *   `runWithRequestId()` (the `x-request-id` header set in src/proxy.ts).
 *   Safe to call outside a request: the field is then omitted.
 * - `debug` is suppressed in production.
 *
 * This module must stay free of Next.js and Supabase imports so it can be used
 * from instrumentation, route handlers, server actions and unit tests alike.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogContext = Record<string, unknown>;

type RequestContext = { requestId?: string };
const requestContext = new AsyncLocalStorage<RequestContext>();

const REQUEST_ID_RE = /^[A-Za-z0-9._:-]{8,128}$/;

/** Accept a client/proxy supplied request ID only when it is short and plain (no log injection). */
export function sanitizeRequestId(value: string | null | undefined): string | undefined {
  return value && REQUEST_ID_RE.test(value) ? value : undefined;
}

/** Run `fn` with a request ID bound for every log line written inside it (including awaited work). */
export function runWithRequestId<T>(requestId: string | null | undefined, fn: () => T): T {
  return requestContext.run({ requestId: sanitizeRequestId(requestId) }, fn);
}

/** The request ID bound by `runWithRequestId()`, or undefined outside one. */
export function currentRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}

// ---------------------------------------------------------------- redaction

export const REDACTED = "[REDACTED]";

const SENSITIVE_KEY = /(password|token|secret|authorization|cookie|apikey|api_key|email|phone|whatsapp|address)/i;

/** Split `clientIp`, `source_ip_hash`, `x-real-ip` into lowercase words. */
function keyWords(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

/**
 * Keys that are always redacted. `ip` is matched as a whole word (`ip`, `clientIp`,
 * `ip_hash`, `x-real-ip`) so that `description`, `shipping` or `recipient` are not.
 * `key$` covers `apiKey`, `serviceKey`, `privateKey` etc.
 */
export function isSensitiveKey(key: string): boolean {
  if (SENSITIVE_KEY.test(key)) return true;
  if (/key$/i.test(key)) return true;
  return keyWords(key).includes("ip");
}

const EMAIL_IN_TEXT = /([A-Za-z0-9])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;

/** Mask email-like substrings: `jane.doe@example.com` → `j***@example.com`. */
export function maskEmails(text: string): string {
  return text.replace(EMAIL_IN_TEXT, "$1***@$2");
}

const MAX_DEPTH = 6;
const MAX_STRING = 2000;
const MAX_ARRAY = 50;

/**
 * Deep copy of `value` with sensitive keys replaced by "[REDACTED]" and email
 * addresses masked inside every string. Cycles and very deep values are cut off.
 * Errors become `{ name, message, code? }` (stack only outside production).
 */
export function redact(value: unknown): unknown {
  return redactInner(value, 0, new WeakSet());
}

function redactInner(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    const masked = maskEmails(value);
    return masked.length > MAX_STRING ? `${masked.slice(0, MAX_STRING)}…` : masked;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function" || typeof value === "symbol") return undefined;
  if (depth >= MAX_DEPTH) return "[Truncated]";
  if (typeof value !== "object") return String(value);
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
  if (value instanceof Error) {
    const out: Record<string, unknown> = { name: value.name, message: redactInner(value.message, depth + 1, seen) };
    const code = (value as { code?: unknown }).code;
    if (typeof code === "string" || typeof code === "number") out.code = code;
    const digest = (value as { digest?: unknown }).digest;
    if (typeof digest === "string") out.digest = digest;
    if (!isProduction() && value.stack) out.stack = redactInner(value.stack, depth + 1, seen);
    return out;
  }
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY).map((v) => redactInner(v, depth + 1, seen));
    if (value.length > MAX_ARRAY) items.push(`[+${value.length - MAX_ARRAY} more]`);
    return items;
  }
  if (value instanceof Map) {
    return redactInner(Object.fromEntries(value), depth, seen);
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = isSensitiveKey(k) ? REDACTED : redactInner(v, depth + 1, seen);
  }
  return out;
}

// ------------------------------------------------------------------ output

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

type LogLine = {
  ts: string;
  level: LogLevel;
  scope: string;
  msg: string;
  requestId?: string;
  ctx?: unknown;
};

function safeStringify(line: LogLine): string {
  try {
    return JSON.stringify(line);
  } catch {
    return JSON.stringify({ ts: line.ts, level: line.level, scope: line.scope, msg: line.msg, requestId: line.requestId, ctx: "[Unserializable]" });
  }
}

function write(level: LogLevel, scope: string, msg: string, ctx?: LogContext): void {
  if (level === "debug" && isProduction()) return;
  const line: LogLine = {
    ts: new Date().toISOString(),
    level,
    scope: String(scope).slice(0, 80),
    msg: maskEmails(String(msg)).slice(0, 500),
  };
  const requestId = currentRequestId();
  if (requestId) line.requestId = requestId;
  if (ctx !== undefined) line.ctx = redact(ctx);
  const out = safeStringify(line);
  // The logger is the one place allowed to write to the console.
  if (level === "error" || level === "warn") console.error(out);
  else console.log(out);
}

export const log = {
  debug: (scope: string, msg: string, ctx?: LogContext) => write("debug", scope, msg, ctx),
  info: (scope: string, msg: string, ctx?: LogContext) => write("info", scope, msg, ctx),
  warn: (scope: string, msg: string, ctx?: LogContext) => write("warn", scope, msg, ctx),
  error: (scope: string, msg: string, ctx?: LogContext) => write("error", scope, msg, ctx),
};
