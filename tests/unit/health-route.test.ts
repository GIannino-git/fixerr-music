/**
 * GET /api/health (src/app/api/health/route.ts) with the public Supabase client mocked.
 * HEALTH_TOKEN and other env values are fake test strings.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const createSupabasePublicClient = vi.fn();
vi.mock("@/lib/supabase/public", () => ({ createSupabasePublicClient: () => createSupabasePublicClient() }));

const { GET } = await import("@/app/api/health/route");

const TOKEN = "FAKE-health-token-0123456789abcdef";
const DB_DETAIL = "connection refused db.internal.example:5432 password authentication failed";

/** Env that passes validateServerEnv() in production, so only the DB check can fail. */
const goodEnv: Record<string, string> = {
  APP_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "FAKE-anon",
  SUPABASE_SERVICE_ROLE_KEY: "FAKE-service",
  IP_HASH_SALT: "FAKE-salt-0123456789",
  NEXT_PUBLIC_SITE_URL: "https://fixerr.example",
  CONTENT_SOURCE: "supabase",
  HEALTH_TOKEN: TOKEN,
};

function dbClient(result: { error: unknown } | Error) {
  const q = {
    from: vi.fn(() => q),
    select: vi.fn(() => q),
    limit: vi.fn(() => q),
    abortSignal: vi.fn(async () => {
      if (result instanceof Error) throw result;
      return { data: [], ...result };
    }),
  };
  return q;
}

const call = (qs = "", headers: Record<string, string> = {}) => GET(new NextRequest(`http://localhost/api/health${qs}`, { headers }), undefined);

beforeEach(() => {
  for (const [k, v] of Object.entries(goodEnv)) vi.stubEnv(k, v);
  for (const k of ["RESEND_API_KEY", "EMAIL_FROM", "PAYMENT_PROVIDER", "CRON_SECRET", "ALLOW_MEMORY_STORE", "RATE_LIMIT_BACKEND", "ADMIN_REQUIRE_MFA"]) vi.stubEnv(k, undefined);
  createSupabasePublicClient.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/health", () => {
  test("liveness: 200 with the envelope, no-store, request id, no DB call", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-request-id")).toBeTruthy();
    expect(await res.json()).toEqual({ ok: true, data: { status: "ok", version: expect.any(String) } });
    expect(createSupabasePublicClient).not.toHaveBeenCalled();
  });

  test.each<[string, string, Record<string, string>]>([
    ["no token", "?deep=1", {}],
    ["wrong token", "?deep=1", { "x-health-token": "wrong" }],
    ["token with an extra character", "?deep=1", { "x-health-token": `${TOKEN}x` }],
    ["token as a query parameter instead of the header", `?deep=1&token=${TOKEN}`, {}],
    ["right token but deep is not 1", "?deep=true", { "x-health-token": TOKEN }],
  ])("deep check, %s -> 404 not_found, no DB call", async (_n, qs, headers) => {
    const res = await call(qs, headers);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, error: { code: "not_found" } });
    expect(createSupabasePublicClient).not.toHaveBeenCalled();
  });

  test("deep check with HEALTH_TOKEN unset -> 404 even with an empty header", async () => {
    vi.stubEnv("HEALTH_TOKEN", undefined);
    expect((await call("?deep=1", { "x-health-token": "" })).status).toBe(404);
  });

  test("right token, healthy DB -> 200 with checks", async () => {
    createSupabasePublicClient.mockReturnValue(dbClient({ error: null }));
    const res = await call("?deep=1", { "x-health-token": TOKEN });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, data: { status: "ok", checks: { env: "ok", database: "ok", email: "not_configured", payments: "manual" } } });
  });

  test.each<[string, { error: unknown } | Error]>([
    ["error result", { error: { code: "08006", message: DB_DETAIL } }],
    ["thrown error", new Error(DB_DETAIL)],
  ])("right token, DB %s -> 503 unhealthy with codes only, no error text", async (_n, result) => {
    createSupabasePublicClient.mockReturnValue(dbClient(result));
    const res = await call("?deep=1", { "x-health-token": TOKEN });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("unhealthy");
    expect(body.error.message).toContain("database:fail");
    for (const leak of ["db.internal", "refused", "password", "08006", TOKEN, "FAKE-"]) expect(text).not.toContain(leak);
  });

  test("an env problem is reported by name only", async () => {
    vi.stubEnv("IP_HASH_SALT", "FAKE-short");
    createSupabasePublicClient.mockReturnValue(dbClient({ error: null }));
    const res = await call("?deep=1", { "x-health-token": TOKEN });
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(text).toContain("IP_HASH_SALT:too_short");
    expect(text).not.toContain("FAKE-short");
  });
});
