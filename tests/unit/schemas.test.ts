import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bookingSchema, checkoutLineSchema, checkoutSchema, contactSchema, newPasswordSchema, registerSchema } from "@/lib/validation/schemas";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const issuesAt = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }, path: string) =>
  (r.error?.issues ?? []).filter((i) => i.path.join(".") === path);

const booking = (over: Record<string, unknown> = {}) => ({
  name: "Jane Doe", email: "  Jane@Example.com ", eventType: "festival", eventDate: "2027-02-01", eventLocation: "Willemstad",
  service: "dj_set", consent: true, ...over,
});

describe("bookingSchema", () => {
  it("accepts a valid request and normalises email", () => {
    const r = bookingSchema.safeParse(booking({ audience: "500", whatsapp: "+599 9 123 4567", website: "" }));
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("jane@example.com");
      expect(r.data.audience).toBe(500);
    }
  });
  it("treats empty / NaN audience as undefined", () => {
    for (const audience of ["", undefined, null, Number.NaN]) {
      const r = bookingSchema.safeParse(booking({ audience }));
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.audience).toBeUndefined();
    }
  });
  it.each([
    ["eventDate", { eventDate: "2026-12-09" }],
    ["eventDate", { eventDate: "01-02-2027" }],
    ["email", { email: "nope" }],
    ["name", { name: "J" }],
    ["eventType", { eventType: "rave" }],
    ["service", { service: "magic" }],
    ["consent", { consent: false }],
    ["audience", { audience: "0" }],
    ["audience", { audience: "1.5" }],
    ["audience", { audience: "abc" }],
    ["whatsapp", { whatsapp: "call me" }],
    ["website", { website: "http://spam.example" }],
  ])("rejects invalid %s", (path, over) => {
    const r = bookingSchema.safeParse(booking(over));
    expect(r.success).toBe(false);
    expect(issuesAt(r as never, path).length).toBeGreaterThan(0);
  });
  it("accepts today's date (still in the future until 23:59:59Z)", () => {
    expect(bookingSchema.safeParse(booking({ eventDate: "2026-12-10" })).success).toBe(true);
  });
});

describe("contactSchema", () => {
  const ok = { name: "Fan", email: "fan@example.com", subject: "Hi", message: "Hello there, big fan!", consent: true };
  it("accepts a valid message", () => {
    expect(contactSchema.safeParse(ok).success).toBe(true);
  });
  it("rejects short message, missing consent and filled honeypot", () => {
    expect(issuesAt(contactSchema.safeParse({ ...ok, message: "short" }) as never, "message")).toHaveLength(1);
    expect(issuesAt(contactSchema.safeParse({ ...ok, consent: undefined }) as never, "consent")).toHaveLength(1);
    expect(issuesAt(contactSchema.safeParse({ ...ok, website: "x" }) as never, "website").length).toBeGreaterThan(0);
  });
});

const checkout = (over: Record<string, unknown> = {}) => ({
  name: "Buyer", email: "buyer@example.com", fulfillment: "pickup", currency: "USD", acceptTerms: true,
  lines: [{ kind: "product", id: "tee-m", quantity: 1 }], ...over,
});

describe("checkoutSchema", () => {
  it("pickup does not require an address", () => {
    expect(checkoutSchema.safeParse(checkout()).success).toBe(true);
  });
  it.each(["local_delivery", "international"])("%s requires an address of at least 8 characters", (fulfillment) => {
    expect(issuesAt(checkoutSchema.safeParse(checkout({ fulfillment })) as never, "address")).toHaveLength(1);
    expect(issuesAt(checkoutSchema.safeParse(checkout({ fulfillment, address: "       short   " })) as never, "address")).toHaveLength(1);
    expect(checkoutSchema.safeParse(checkout({ fulfillment, address: "Kaya Grandi 1, Willemstad" })).success).toBe(true);
  });
  it("upper-cases the discount code", () => {
    const r = checkoutSchema.safeParse(checkout({ discountCode: " summer10 " }));
    expect(r.success && r.data.discountCode).toBe("SUMMER10");
  });
  it("rejects empty cart, too many lines, bad currency, no terms, honeypot", () => {
    expect(checkoutSchema.safeParse(checkout({ lines: [] })).success).toBe(false);
    expect(checkoutSchema.safeParse(checkout({ lines: Array.from({ length: 51 }, () => ({ kind: "product", id: "x", quantity: 1 })) })).success).toBe(false);
    expect(checkoutSchema.safeParse(checkout({ currency: "EUR" })).success).toBe(false);
    expect(checkoutSchema.safeParse(checkout({ acceptTerms: false })).success).toBe(false);
    expect(checkoutSchema.safeParse(checkout({ website: "bot" })).success).toBe(false);
  });
});

describe("checkoutLineSchema quantity bounds", () => {
  it.each([1, 20, "3"])("accepts %s", (quantity) => {
    expect(checkoutLineSchema.safeParse({ kind: "product", id: "x", quantity }).success).toBe(true);
  });
  it.each([0, -1, 21, 1.5, 1e9, "abc"])("rejects %s", (quantity) => {
    expect(checkoutLineSchema.safeParse({ kind: "product", id: "x", quantity }).success).toBe(false);
  });
  it("rejects unknown kind and empty id", () => {
    expect(checkoutLineSchema.safeParse({ kind: "service", id: "x", quantity: 1 }).success).toBe(false);
    expect(checkoutLineSchema.safeParse({ kind: "product", id: "", quantity: 1 }).success).toBe(false);
  });
});

describe("strongPassword (via newPasswordSchema / registerSchema)", () => {
  it("accepts a strong matching password", () => {
    expect(newPasswordSchema.safeParse({ password: "Fixerr2026Music", confirm: "Fixerr2026Music" }).success).toBe(true);
  });
  it.each([
    ["too short", "Ab1defghijk"],
    ["no lowercase", "ABCDEFGHIJK1"],
    ["no uppercase", "abcdefghijk1"],
    ["no digit", "Abcdefghijkl"],
    ["too long", `Aa1${"x".repeat(200)}`],
  ])("rejects %s", (_l, password) => {
    expect(issuesAt(newPasswordSchema.safeParse({ password, confirm: password }) as never, "password").length).toBeGreaterThan(0);
  });
  it("rejects mismatched confirmation", () => {
    expect(issuesAt(newPasswordSchema.safeParse({ password: "Fixerr2026Music", confirm: "Fixerr2026Musik" }) as never, "confirm")).toHaveLength(1);
  });
  it("registerSchema requires terms and applies the same password rules", () => {
    const base = { displayName: "Fan", email: "f@example.com", password: "Fixerr2026Music", confirm: "Fixerr2026Music", acceptTerms: true };
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "weak", confirm: "weak" }).success).toBe(false);
  });
});
