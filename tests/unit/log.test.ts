/**
 * src/lib/log.ts: redaction, email masking, JSON-line output, request-ID context.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  REDACTED,
  currentRequestId,
  isSensitiveKey,
  log,
  maskEmails,
  redact,
  runWithRequestId,
  sanitizeRequestId,
} from "@/lib/log";

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Capture console.log / console.error lines written by the logger. */
function captureConsole() {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  const lines = () => [...out.mock.calls, ...err.mock.calls].map((c) => c[0] as string);
  return { out, err, lines };
}

describe("isSensitiveKey", () => {
  test.each([
    "password", "newPassword", "token", "access_token", "refreshToken", "authorization", "Authorization",
    "cookie", "set-cookie", "apikey", "apiKey", "api_key", "x-api-key", "serviceKey", "privateKey", "key",
    "email", "customerEmail", "phone", "whatsapp", "address", "secret", "client_secret",
    "ip", "IP", "clientIp", "clientIP", "ip_hash", "source_ip_hash", "x-real-ip",
  ])("%s is sensitive", (k) => {
    expect(isSensitiveKey(k)).toBe(true);
  });

  // Finding QA-LOG-2: x-forwarded-for carries the client IP (same data as x-real-ip, which is
  // redacted) but contains no "ip" word, so it is logged in clear if a header map is passed.
  test.fails("BUG: x-forwarded-for (client IP list) is not treated as sensitive", () => {
    expect(isSensitiveKey("x-forwarded-for")).toBe(true);
  });

  test.each(["description", "shipping", "recipient", "recipients", "zip", "tip", "membership", "status", "orderNumber", "keyword"])(
    "%s is not sensitive",
    (k) => {
      expect(isSensitiveKey(k)).toBe(false);
    },
  );
});

describe("redact", () => {
  test("replaces sensitive keys at every depth, in objects and arrays", () => {
    const input = {
      password: "hunter2",
      token: "tok",
      authorization: "Bearer abc",
      cookie: "sb=1",
      apikey: "k1",
      serviceKey: "k2",
      email: "jane@example.com",
      phone: "+5999",
      ip: "10.0.0.1",
      clientIp: "10.0.0.2",
      ip_hash: "deadbeef",
      description: "keep me",
      shipping: 500,
      recipient: "Jane",
      nested: {
        deeper: { Authorization: "Bearer xyz", apiKey: "k3", note: "ok" },
        list: [{ password: "p" }, { phone: "1" }, { description: "d" }],
      },
    };
    expect(redact(input)).toEqual({
      password: REDACTED,
      token: REDACTED,
      authorization: REDACTED,
      cookie: REDACTED,
      apikey: REDACTED,
      serviceKey: REDACTED,
      email: REDACTED,
      phone: REDACTED,
      ip: REDACTED,
      clientIp: REDACTED,
      ip_hash: REDACTED,
      description: "keep me",
      shipping: 500,
      recipient: "Jane",
      nested: {
        deeper: { Authorization: REDACTED, apiKey: REDACTED, note: "ok" },
        list: [{ password: REDACTED }, { phone: REDACTED }, { description: "d" }],
      },
    });
  });

  test("does not mutate the input", () => {
    const input = { password: "x", nested: { token: "y" } };
    redact(input);
    expect(input).toEqual({ password: "x", nested: { token: "y" } });
  });

  test("masks emails inside strings, including array items and non-sensitive keys", () => {
    expect(redact({ note: "mail jane.doe@example.com now", list: ["a@b.co", "plain"] })).toEqual({
      note: "mail j***@example.com now",
      list: ["a***@b.co", "plain"],
    });
    expect(redact("x@y.example.org")).toBe("x***@y.example.org");
  });

  test("primitives, null and undefined pass through; functions and symbols are dropped", () => {
    expect(redact(null)).toBeNull();
    expect(redact(undefined)).toBeUndefined();
    expect(redact(42)).toBe(42);
    expect(redact(true)).toBe(true);
    expect(redact(BigInt(10))).toBe("10");
    expect(redact({ f: () => 1 })).toEqual({ f: undefined });
  });

  test("circular objects do not crash", () => {
    const a: Record<string, unknown> = { name: "a" };
    a.self = a;
    const arr: unknown[] = [];
    arr.push(arr);
    expect(redact(a)).toEqual({ name: "a", self: "[Circular]" });
    expect(redact(arr)).toEqual(["[Circular]"]);
    // A circular structure inside a log context must still produce a line.
    const { lines } = captureConsole();
    expect(() => log.info("t", "cyclic", { a })).not.toThrow();
    expect(JSON.parse(lines()[0]).ctx).toEqual({ a: { name: "a", self: "[Circular]" } });
  });

  test("very deep values are truncated, long arrays and strings are capped", () => {
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 10; i++) deep = { d: deep };
    expect(JSON.stringify(redact(deep))).toContain("[Truncated]");
    const long = redact(Array.from({ length: 60 }, (_, i) => i)) as unknown[];
    expect(long).toHaveLength(51);
    expect(long.at(-1)).toBe("[+10 more]");
    expect((redact("x".repeat(3000)) as string).length).toBe(2001);
  });

  test("Errors become { name, message, code } with emails masked; no stack in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const e = Object.assign(new Error("failed for jane@example.com"), { code: "23505" });
    expect(redact(e)).toEqual({ name: "Error", message: "failed for j***@example.com", code: "23505" });
  });

  test("Maps are redacted like objects", () => {
    expect(redact(new Map<string, unknown>([["token", "t"], ["ok", 1]]))).toEqual({ token: REDACTED, ok: 1 });
  });
});

describe("maskEmails", () => {
  test.each([
    ["jane.doe@example.com", "j***@example.com"],
    ["Contact: A.B+tag@sub.example.co.uk, thanks", "Contact: A***@sub.example.co.uk, thanks"],
    ["two a@b.co and c@d.io", "two a***@b.co and c***@d.io"],
    ["no email here", "no email here"],
    ["user@localhost", "user@localhost"],
  ])("%s", (input, expected) => {
    expect(maskEmails(input)).toBe(expected);
  });

  // Finding QA-LOG-1: the app's own email schema (zod z.email()) accepts an apostrophe in the
  // local part, but the mask regex restarts after it, so the part before the apostrophe leaks.
  test.fails("BUG: an apostrophe in a valid email's local part leaks the start of the address", () => {
    expect(maskEmails("jane.o'brien@example.com")).toBe("j***@example.com");
  });
});

describe("log output", () => {
  test("a single JSON line with ts, level, scope, msg; ctx redacted", () => {
    const { out, lines } = captureConsole();
    log.info("checkout", "order created", { email: "a@b.co", orderNumber: "FX-1" });
    expect(out).toHaveBeenCalledTimes(1);
    const raw = lines()[0];
    expect(raw).not.toContain("\n");
    const line = JSON.parse(raw);
    expect(Object.keys(line)).toEqual(["ts", "level", "scope", "msg", "ctx"]);
    expect(line).toMatchObject({ level: "info", scope: "checkout", msg: "order created", ctx: { email: REDACTED, orderNumber: "FX-1" } });
    expect(new Date(line.ts).toISOString()).toBe(line.ts);
  });

  test("warn and error go to console.error; info and debug to console.log", () => {
    vi.stubEnv("NODE_ENV", "development");
    const { out, err } = captureConsole();
    log.debug("s", "d");
    log.info("s", "i");
    log.warn("s", "w");
    log.error("s", "e");
    expect(out.mock.calls.map((c) => JSON.parse(c[0] as string).level)).toEqual(["debug", "info"]);
    expect(err.mock.calls.map((c) => JSON.parse(c[0] as string).level)).toEqual(["warn", "error"]);
  });

  test("debug is suppressed when NODE_ENV=production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const { out, err } = captureConsole();
    log.debug("s", "hidden");
    expect(out).not.toHaveBeenCalled();
    expect(err).not.toHaveBeenCalled();
    log.info("s", "shown");
    expect(out).toHaveBeenCalledTimes(1);
  });

  test("msg is email-masked; newlines in msg stay inside one JSON line", () => {
    const { lines } = captureConsole();
    log.info("s", "login failed for jane@example.com\nINJECTED {\"level\":\"error\"}");
    const all = lines();
    expect(all).toHaveLength(1);
    expect(all[0].split("\n")).toHaveLength(1);
    expect(JSON.parse(all[0]).msg).toContain("j***@example.com");
    expect(all[0]).not.toContain("jane@example.com");
  });

  test("ctx is omitted when not given", () => {
    const { lines } = captureConsole();
    log.info("s", "m");
    expect(JSON.parse(lines()[0])).not.toHaveProperty("ctx");
  });
});

describe("request ID context", () => {
  test("runWithRequestId binds the ID for sync and awaited work; absent outside", async () => {
    expect(currentRequestId()).toBeUndefined();
    const { lines } = captureConsole();
    await runWithRequestId("req-12345678", async () => {
      expect(currentRequestId()).toBe("req-12345678");
      await new Promise((r) => setTimeout(r, 1));
      expect(currentRequestId()).toBe("req-12345678");
      log.info("t", "inside");
    });
    log.info("t", "outside");
    expect(currentRequestId()).toBeUndefined();
    const [inside, outside] = lines().map((l) => JSON.parse(l));
    expect(inside.requestId).toBe("req-12345678");
    expect(outside).not.toHaveProperty("requestId");
  });

  test("nested contexts do not leak into each other", () => {
    runWithRequestId("outer-1234", () => {
      runWithRequestId("inner-5678", () => expect(currentRequestId()).toBe("inner-5678"));
      expect(currentRequestId()).toBe("outer-1234");
    });
  });

  test("an invalid ID is dropped rather than bound", () => {
    runWithRequestId("bad id\n{}", () => expect(currentRequestId()).toBeUndefined());
  });

  test.each([
    ["12345678", true],
    ["abc-DEF_1.2:3", true],
    ["a".repeat(128), true],
    ["2f1c3a1e-6d1b-4b7e-9c55-0a4f7c2b9e10", true],
    ["short", false],
    ["1234567", false],
    ["a".repeat(129), false],
    ["has space 123", false],
    ["new\nline1234", false],
    ["quote\"12345", false],
    ["<script>1234", false],
    ["ünïcode-1234", false],
    ["", false],
  ])("sanitizeRequestId(%j) accepted=%s", (input, accepted) => {
    expect(sanitizeRequestId(input)).toBe(accepted ? input : undefined);
  });

  test("sanitizeRequestId(null/undefined) is undefined", () => {
    expect(sanitizeRequestId(null)).toBeUndefined();
    expect(sanitizeRequestId(undefined)).toBeUndefined();
  });
});
