/**
 * src/instrumentation.ts: register() startup env check and onRequestError() logging.
 * process.env is stubbed per test; every stubbed secret is an obviously fake value.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { onRequestError, register } from "@/instrumentation";

const FAKE_SALT = "FAKE-salt-zz9"; // 13 chars: too short on purpose

/** Variables validateServerEnv() reads; cleared so the host shell cannot influence the result. */
const ENV_KEYS = [
  "NODE_ENV", "APP_ENV", "VERCEL", "VERCEL_ENV", "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY", "CONTENT_SOURCE", "ALLOW_MEMORY_STORE", "RATE_LIMIT_BACKEND", "ADMIN_REQUIRE_MFA", "ALLOW_INDEXING",
  "IP_HASH_SALT", "TRUSTED_IP_HEADER", "RESEND_API_KEY", "EMAIL_FROM", "CONTACT_NOTIFICATION_EMAIL", "BOOKING_NOTIFICATION_EMAIL",
  "PAYMENT_PROVIDER", "PAYMENT_WEBHOOK_SECRET", "MANUAL_PAYMENT_INSTRUCTIONS", "HEALTH_TOKEN", "CRON_SECRET",
];

let errSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  for (const k of ENV_KEYS) vi.stubEnv(k, undefined);
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const allOutput = () => [...errSpy.mock.calls, ...logSpy.mock.calls].map((c) => String(c[0])).join("\n");

describe("register()", () => {
  test("throws in production, naming variables and codes only", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("IP_HASH_SALT", FAKE_SALT);
    const err = await register().then(() => null, (e: unknown) => e as Error);
    expect(err).toBeInstanceOf(Error);
    expect(err!.message).toMatch(/^Refusing to start/);
    expect(err!.message).toContain("IP_HASH_SALT:too_short");
    expect(err!.message).toContain("SUPABASE_SERVICE_ROLE_KEY:missing");
    expect(err!.message).toContain("CONTENT_SOURCE:missing");
    expect(err!.message).not.toContain(FAKE_SALT);
    // The startup log line is an error and carries no values either.
    const line = JSON.parse(errSpy.mock.calls.at(-1)![0] as string);
    expect(line).toMatchObject({ level: "error", scope: "startup", msg: "environment_invalid" });
    expect(line.ctx.problems).toContain("IP_HASH_SALT:too_short");
    expect(allOutput()).not.toContain(FAKE_SALT);
  });

  test("Vercel production (NODE_ENV + VERCEL_ENV) also refuses to start", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    await expect(register()).rejects.toThrow(/Refusing to start/);
  });

  test("only warns outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("IP_HASH_SALT", FAKE_SALT);
    vi.stubEnv("RATE_LIMIT_BACKEND", "memory");
    await expect(register()).resolves.toBeUndefined();
    const line = JSON.parse(errSpy.mock.calls.at(-1)![0] as string);
    expect(line).toMatchObject({ level: "warn", msg: "environment_warnings" });
    expect(line.ctx.problems).toEqual(expect.arrayContaining(["IP_HASH_SALT:too_short", "RATE_LIMIT_BACKEND:unsafe_in_production"]));
    expect(allOutput()).not.toContain(FAKE_SALT);
  });

  test("does nothing on the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("APP_ENV", "production");
    await expect(register()).resolves.toBeUndefined();
    expect(errSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
  });
});

describe("onRequestError()", () => {
  const ctx = {
    routerKind: "App Router" as const,
    routePath: "/shop/[slug]",
    routeType: "render" as const,
    renderSource: "react-server-components" as const,
    revalidateReason: undefined,
  };

  test("logs path without query, digest and request ID; drops cookies, auth headers and emails", async () => {
    const err = Object.assign(new Error("boom for jane.doe@example.com"), { digest: "123" });
    await onRequestError(
      err,
      {
        path: "/shop/tee?token=abc&email=jane%40example.com",
        method: "POST",
        headers: { "x-request-id": "rid-12345678", cookie: "sb-access-token=COOKIE-SECRET", authorization: "Bearer AUTH-SECRET" },
      },
      ctx,
    );
    const raw = errSpy.mock.calls.at(-1)![0] as string;
    const line = JSON.parse(raw);
    expect(line).toMatchObject({
      level: "error",
      scope: "request",
      msg: "unhandled_error",
      ctx: { path: "/shop/tee", method: "POST", requestId: "rid-12345678", digest: "123", routePath: "/shop/[slug]", routeType: "render" },
    });
    expect(line.ctx.error).toEqual({ name: "Error", message: "boom for j***@example.com" });
    for (const s of ["token=abc", "COOKIE-SECRET", "AUTH-SECRET", "jane.doe@example.com", "jane%40example.com", "?"]) {
      expect(raw).not.toContain(s);
    }
  });

  test("an invalid x-request-id is dropped; array headers use the first value", async () => {
    await onRequestError(new Error("x"), { path: "/", method: "GET", headers: { "x-request-id": "bad id\n" } }, ctx);
    expect(JSON.parse(errSpy.mock.calls.at(-1)![0] as string).ctx).not.toHaveProperty("requestId");
    await onRequestError(new Error("x"), { path: "/", method: "GET", headers: { "x-request-id": ["first-1234", "second-1234"] } }, ctx);
    expect(JSON.parse(errSpy.mock.calls.at(-1)![0] as string).ctx.requestId).toBe("first-1234");
  });

  test("a non-Error throw is stringified and capped", async () => {
    await onRequestError("x".repeat(500), { path: "/", method: "GET", headers: {} }, ctx);
    expect(JSON.parse(errSpy.mock.calls.at(-1)![0] as string).ctx.error).toHaveLength(200);
  });

  test("an email in the path itself is masked", async () => {
    await onRequestError(new Error("x"), { path: "/u/jane@example.com", method: "GET", headers: {} }, ctx);
    const raw = errSpy.mock.calls.at(-1)![0] as string;
    expect(raw).not.toContain("jane@example.com");
  });

  test("does nothing on the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await onRequestError(new Error("x"), { path: "/", method: "GET", headers: {} }, ctx);
    expect(errSpy).not.toHaveBeenCalled();
  });
});
