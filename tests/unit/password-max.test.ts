/**
 * Password length cap (bcrypt limit) in loginSchema and registerSchema.
 */
import { describe, expect, test } from "vitest";
import { loginSchema, newPasswordSchema, registerSchema } from "@/lib/validation/schemas";

/** Meets the strength rules (lower, upper, digit) at any length >= 3. */
const pw = (len: number) => "Aa1" + "x".repeat(len - 3);

const login = (password: string) => loginSchema.safeParse({ email: "jane@example.com", password });
const register = (password: string) =>
  registerSchema.safeParse({ displayName: "Jane Doe", email: "jane@example.com", password, confirm: password, acceptTerms: true });
const pwIssues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  (r.error?.issues ?? []).filter((i) => i.path[0] === "password").map((i) => i.message);

describe("loginSchema password", () => {
  test("72 characters is accepted", () => expect(login(pw(72)).success).toBe(true));
  test("73 characters is rejected with the length message", () => {
    const r = login(pw(73));
    expect(r.success).toBe(false);
    expect(pwIssues(r)).toContain("Use 72 characters or fewer.");
  });
  test("empty is rejected", () => expect(login("").success).toBe(false));
});

describe("registerSchema password", () => {
  test("72 characters is accepted", () => expect(register(pw(72)).success).toBe(true));
  test("73 characters is rejected with the length message", () => {
    const r = register(pw(73));
    expect(r.success).toBe(false);
    expect(pwIssues(r)).toContain("Use 72 characters or fewer.");
  });
  test("12 is the minimum", () => {
    expect(register(pw(12)).success).toBe(true);
    expect(register(pw(11)).success).toBe(false);
  });
});

test("newPasswordSchema has the same cap", () => {
  expect(newPasswordSchema.safeParse({ password: pw(72), confirm: pw(72) }).success).toBe(true);
  expect(newPasswordSchema.safeParse({ password: pw(73), confirm: pw(73) }).success).toBe(false);
});

// Finding QA-PW-1: the cap counts UTF-16 code units, but bcrypt (Supabase Auth) limits BYTES.
// A 72-character password with non-ASCII letters (e.g. "é", 2 bytes in UTF-8) passes the form
// and is over the 72-byte limit, so Auth rejects or truncates it instead of the form showing the
// length message.
test.fails("BUG: the 72 limit is characters, not UTF-8 bytes (bcrypt limit)", () => {
  const p = "Aa1" + "é".repeat(69); // 72 characters, 141 bytes
  expect(Buffer.byteLength(p, "utf8")).toBe(141);
  expect(register(p).success).toBe(false);
});
