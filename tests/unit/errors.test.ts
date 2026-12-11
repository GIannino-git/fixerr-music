/**
 * src/lib/errors.ts: AppError, isPermissionError, toActionResult.
 */
import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AppError, GENERIC_MESSAGE, PERMISSION_MESSAGE, isPermissionError, toActionResult } from "@/lib/errors";

let errSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

/** Capture whatever a Next.js control-flow helper throws. */
function thrownBy(fn: () => never): unknown {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error("expected a throw");
}

describe("AppError", () => {
  test("carries code, status, publicMessage and cause", () => {
    const cause = new Error("db detail");
    const e = new AppError("conflict", 409, "Already exists.", { cause });
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe("AppError");
    expect(e.code).toBe("conflict");
    expect(e.status).toBe(409);
    expect(e.publicMessage).toBe("Already exists.");
    expect(e.cause).toBe(cause);
  });
});

describe("isPermissionError", () => {
  test.each([
    [Object.assign(new Error("nope"), { name: "ForbiddenError" }), true],
    [new Error("forbidden"), true],
    [new Error("forbidden:mfa_required"), true],
    [{ code: "42501", message: "permission denied for table orders" }, true],
    [new Error("not forbidden at all"), false],
    [new Error("forbiddenx"), false],
    [{ code: "23505" }, false],
    [null, false],
    ["forbidden", false],
  ])("%#", (e, expected) => {
    expect(isPermissionError(e)).toBe(expected);
  });
});

describe("toActionResult", () => {
  test("AppError maps to its publicMessage", () => {
    expect(toActionResult(new AppError("x", 409, "Public msg"))).toEqual({ ok: false, message: "Public msg" });
  });

  test("a 5xx AppError is logged with its code but returns only the public message", () => {
    const r = toActionResult(new AppError("db_down", 503, "Try later.", { cause: new Error("host 10.0.0.1 refused") }));
    expect(r).toEqual({ ok: false, message: "Try later." });
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(errSpy.mock.calls[0][0] as string)).toMatchObject({ level: "error", msg: "db_down" });
  });

  test("permission errors map to PERMISSION_MESSAGE", () => {
    expect(toActionResult(Object.assign(new Error("forbidden:mfa_required"), { name: "ForbiddenError" }))).toEqual({ ok: false, message: PERMISSION_MESSAGE });
    expect(toActionResult({ code: "42501", message: "permission denied for table x" })).toEqual({ ok: false, message: PERMISSION_MESSAGE });
  });

  test.each([
    new Error("connect ECONNREFUSED db.internal:5432 password=hunter2"),
    new TypeError("Cannot read properties of undefined (reading 'id')"),
    "a thrown string with secret",
    { message: "duplicate key value violates unique constraint \"users_email_key\"", code: "23505" },
    undefined,
  ])("unknown error %# gives GENERIC_MESSAGE and never leaks its message", (e) => {
    const r = toActionResult(e);
    expect(r).toEqual({ ok: false, message: GENERIC_MESSAGE });
    expect(JSON.stringify(r)).not.toMatch(/ECONNREFUSED|hunter2|Cannot read|secret|duplicate key/);
  });

  test("redirect() is re-thrown untouched", () => {
    const e = thrownBy(() => redirect("/account"));
    expect(() => toActionResult(e)).toThrow(e as Error);
  });

  test("notFound() is re-thrown untouched", () => {
    const e = thrownBy(() => notFound());
    expect(() => toActionResult(e)).toThrow(e as Error);
  });
});
