/**
 * src/lib/http/response.ts (ok / fail / withRoute) and src/lib/http/query.ts
 * (listQuerySchema, escapeIlike, rangeFor).
 */
import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { currentRequestId } from "@/lib/log";
import { escapeIlike, listQuerySchema, rangeFor } from "@/lib/http/query";
import { fail, ok, withRoute } from "@/lib/http/response";

let errSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("ok / fail envelopes", () => {
  test("ok(): 200, { ok: true, data }, Cache-Control no-store", async () => {
    const r = ok({ a: 1 });
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("content-type")).toContain("application/json");
    expect(await r.json()).toEqual({ ok: true, data: { a: 1 } });
  });

  test("ok() honours a custom status and keeps no-store even if init tries to override it", async () => {
    const r = ok(null, { status: 201, headers: { "Cache-Control": "public, max-age=600", "x-extra": "1" } });
    expect(r.status).toBe(201);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-extra")).toBe("1");
    expect(await r.json()).toEqual({ ok: true, data: null });
  });

  test("fail(): status, { ok: false, error: { code } }, no-store; message only when given", async () => {
    const f = fail("bad_request", 400);
    expect(f.status).toBe(400);
    expect(f.headers.get("cache-control")).toBe("no-store");
    expect(await f.json()).toEqual({ ok: false, error: { code: "bad_request" } });
    const g = fail("rate_limited", 429, "Too many requests.");
    expect(g.status).toBe(429);
    expect(await g.json()).toEqual({ ok: false, error: { code: "rate_limited", message: "Too many requests." } });
  });
});

describe("withRoute", () => {
  test("a thrown Error becomes 500 internal_error with no message or stack in the body", async () => {
    const h = withRoute(async () => {
      throw new Error("secret detail at /srv/app/node_modules/x.js:1:1");
    });
    const res = await h(new Request("http://x/api/t?token=abc"), undefined);
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ ok: false, error: { code: "internal_error" } });
    expect(text).not.toMatch(/secret|stack|node_modules|at /);
  });

  test("the error is logged with path only (no query string) and the request ID", async () => {
    const h = withRoute(async () => {
      throw new Error("boom");
    }, { scope: "t" });
    const res = await h(new Request("http://x/api/t?token=abc", { headers: { "x-request-id": "rid-12345678" } }), undefined);
    expect(res.headers.get("x-request-id")).toBe("rid-12345678");
    const line = errSpy.mock.calls.at(-1)![0] as string;
    expect(line).not.toContain("token=abc");
    expect(JSON.parse(line)).toMatchObject({ level: "error", scope: "t", msg: "unhandled_error", requestId: "rid-12345678", ctx: { path: "/api/t", method: "GET" } });
  });

  test("adds a fresh UUID x-request-id when none or an invalid one is sent", async () => {
    const h = withRoute(async () => ok(1));
    const a = await h(new Request("http://x/"), undefined);
    expect(a.headers.get("x-request-id")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    const b = await h(new Request("http://x/", { headers: { "x-request-id": "bad id <script>" } }), undefined);
    expect(b.headers.get("x-request-id")).not.toContain("script");
    expect(b.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("binds the request ID for the handler's own log lines", async () => {
    let seen: string | undefined;
    const h = withRoute(async () => {
      seen = currentRequestId();
      return ok(1);
    });
    await h(new Request("http://x/", { headers: { "x-request-id": "bound-1234" } }), undefined);
    expect(seen).toBe("bound-1234");
  });

  test("an AppError becomes fail(code, status, publicMessage)", async () => {
    const h = withRoute(async () => {
      throw new AppError("gone", 410, "Gone.");
    });
    const r = await h(new Request("http://x/", { headers: { "x-request-id": "abc-12345678" } }), undefined);
    expect(r.status).toBe(410);
    expect(r.headers.get("x-request-id")).toBe("abc-12345678");
    expect(await r.json()).toEqual({ ok: false, error: { code: "gone", message: "Gone." } });
  });

  test("an immutable-header response (Response.redirect) still gets x-request-id", async () => {
    const h = withRoute(async () => Response.redirect("http://x/elsewhere", 303));
    const r = await h(new Request("http://x/"), undefined);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("http://x/elsewhere");
    expect(r.headers.get("x-request-id")).toBeTruthy();
  });

  test("Next control-flow errors are re-thrown", async () => {
    await expect(withRoute(async () => notFound())(new Request("http://x/"), undefined)).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    await expect(withRoute(async () => redirect("/login"))(new Request("http://x/"), undefined)).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
  });
});

describe("listQuerySchema", () => {
  test("defaults", () => {
    expect(listQuerySchema.parse({})).toEqual({ page: 1, size: 25, q: "", dir: "desc" });
  });

  test("valid values are coerced and kept", () => {
    expect(listQuerySchema.parse({ page: "3", size: "100", q: "  hi  ", dir: "asc", sort: "created_at" })).toEqual({ page: 3, size: 100, q: "hi", dir: "asc", sort: "created_at" });
  });

  test.each([
    [{ page: "0" }, "page", 1],
    [{ page: "-5" }, "page", 1],
    [{ page: "1.5" }, "page", 1],
    [{ page: "abc" }, "page", 1],
    [{ page: "10000" }, "page", 10_000],
    [{ page: "10001" }, "page", 1],
    [{ size: "0" }, "size", 25],
    [{ size: "101" }, "size", 25],
    [{ size: "500" }, "size", 25],
    [{ size: "1" }, "size", 1],
    [{ dir: "DESC" }, "dir", "desc"],
    [{ dir: "sideways" }, "dir", "desc"],
  ])("out-of-range %j falls back: %s = %j", (input, key, expected) => {
    expect(listQuerySchema.parse(input)[key as "page"]).toBe(expected);
  });

  test("q: control characters removed, trimmed, cut to 100", () => {
    expect(listQuerySchema.parse({ q: "a\u0000b\nc\u007f" }).q).toBe("abc");
    expect(listQuerySchema.parse({ q: "x".repeat(150) }).q).toHaveLength(100);
    expect(listQuerySchema.parse({ q: ["array"] }).q).toBe("");
  });

  test.each(["a;drop", "Created", "1col", "a b", "x".repeat(64), "name,id"])("sort %j is dropped", (sort) => {
    expect(listQuerySchema.parse({ sort }).sort).toBeUndefined();
  });
});

describe("escapeIlike", () => {
  test.each([
    ["plain", "plain"],
    ["50%", "50\\%"],
    ["a_b", "a\\_b"],
    ["back\\slash", "back\\\\slash"],
    ["a,b", "ab"],
    ["(x)", "x"],
    ["wild*card", "wildcard"],
    ["50%_a\\b,(c)*", "50\\%\\_a\\\\bc"],
    ["", ""],
  ])("%j -> %j", (input, expected) => {
    expect(escapeIlike(input)).toBe(expected);
  });

  test.each([
    "a,id.eq.1",
    "x%,email.ilike.*",
    "a),or(role.eq.super_admin",
    "foo,and(id.gt.0,id.lt.9)",
    "%,status.neq.published",
  ])("PostgREST filter injection %j cannot add a condition or group", (attack) => {
    const out = escapeIlike(attack);
    expect(out).not.toMatch(/[,()*]/);
    // Every % and _ left in the output is escaped.
    expect(out.replace(/\\[\\%_]/g, "")).not.toMatch(/[%_\\]/);
  });

  test("the documented use keeps a single filter condition", () => {
    const filter = `name.ilike.%${escapeIlike("a,id.eq.1")}%`;
    expect(filter).toBe("name.ilike.%aid.eq.1%");
    expect(filter.split(",")).toHaveLength(1);
  });
});

describe("rangeFor", () => {
  test.each([
    [1, 25, 0, 24],
    [3, 10, 20, 29],
    [2, 100, 100, 199],
    [0, 10, 0, 9],
    [-1, 10, 0, 9],
    [Number.NaN, 10, 0, 9],
    [2.7, 10, 10, 19],
    [1, 1000, 0, 99],
    [1, 0, 0, 0],
    [1, Number.NaN, 0, 24],
  ])("page %s size %s -> %s..%s", (page, size, from, to) => {
    expect(rangeFor(page, size)).toEqual({ from, to });
  });
});
