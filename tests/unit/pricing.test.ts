import { describe, expect, it } from "vitest";
import { applyDiscount, convertCents, formatMoney, formatPrice, type DiscountCode } from "@/lib/pricing";

const NOW = new Date("2026-06-15T12:00:00Z");
const code = (over: Partial<DiscountCode> = {}): DiscountCode => ({ code: "TEST", type: "percent", value: 10, active: true, ...over });

describe("convertCents", () => {
  it("returns USD cents unchanged (rounded to integer)", () => {
    expect(convertCents(1999, "USD", 1.79)).toBe(1999);
    expect(convertCents(10.4, "USD", 1.79)).toBe(10);
    expect(convertCents(10.5, "USD", 1.79)).toBe(11);
  });
  it("converts to XCG at the peg rate and rounds to whole cents", () => {
    expect(convertCents(1000, "XCG", 1.79)).toBe(1790);
    expect(convertCents(1999, "XCG", 1.79)).toBe(3578); // 3578.21
    expect(convertCents(1, "XCG", 1.79)).toBe(2); // 1.79
    expect(Number.isInteger(convertCents(333, "XCG", 1.7925))).toBe(true);
  });
  it("handles zero", () => {
    expect(convertCents(0, "XCG", 1.79)).toBe(0);
  });
});

describe("formatMoney / formatPrice", () => {
  it("formats USD with symbol and thousands separator", () => {
    expect(formatMoney(123456, "USD")).toBe("$1,234.56");
    expect(formatMoney(0, "USD")).toBe("$0.00");
    expect(formatMoney(5, "USD")).toBe("$0.05");
  });
  it("formats XCG manually with code prefix and 2 decimals", () => {
    expect(formatMoney(179000, "XCG")).toBe("XCG 1,790.00");
    expect(formatMoney(7, "XCG")).toBe("XCG 0.07");
  });
  it("formatPrice converts then formats", () => {
    expect(formatPrice(2500, "USD", 1.79)).toBe("$25.00");
    expect(formatPrice(2500, "XCG", 1.79)).toBe("XCG 44.75");
  });
});

describe("applyDiscount", () => {
  it("returns 0 with no discount", () => {
    expect(applyDiscount(1000, null, NOW)).toEqual({ discountCents: 0 });
  });
  it("applies a percentage discount with rounding", () => {
    expect(applyDiscount(1000, code({ value: 10 }), NOW)).toEqual({ discountCents: 100 });
    expect(applyDiscount(999, code({ value: 15 }), NOW)).toEqual({ discountCents: 150 }); // 149.85
    expect(applyDiscount(333, code({ value: 50 }), NOW)).toEqual({ discountCents: 167 }); // 166.5
  });
  it("clamps percentage to 0..100", () => {
    expect(applyDiscount(1000, code({ value: 150 }), NOW).discountCents).toBe(1000);
    expect(applyDiscount(1000, code({ value: -20 }), NOW).discountCents).toBe(0);
  });
  it("applies a fixed discount but never more than the subtotal", () => {
    expect(applyDiscount(5000, code({ type: "fixed", value: 1500 }), NOW).discountCents).toBe(1500);
    expect(applyDiscount(1000, code({ type: "fixed", value: 5000 }), NOW).discountCents).toBe(1000);
    expect(applyDiscount(1000, code({ type: "fixed", value: -500 }), NOW).discountCents).toBe(0);
  });
  it("rejects inactive, not started, expired, minimum not met, exhausted", () => {
    expect(applyDiscount(1000, code({ active: false }), NOW)).toEqual({ discountCents: 0, reason: "inactive" });
    expect(applyDiscount(1000, code({ startsAt: "2026-07-01T00:00:00Z" }), NOW)).toEqual({ discountCents: 0, reason: "not_started" });
    expect(applyDiscount(1000, code({ endsAt: "2026-06-01T00:00:00Z" }), NOW)).toEqual({ discountCents: 0, reason: "expired" });
    expect(applyDiscount(1000, code({ minSubtotalCents: 2000 }), NOW)).toEqual({ discountCents: 0, reason: "minimum_not_met" });
    expect(applyDiscount(1000, code({ maxRedemptions: 5, redemptions: 5 }), NOW)).toEqual({ discountCents: 0, reason: "exhausted" });
    expect(applyDiscount(1000, code({ maxRedemptions: 0 }), NOW)).toEqual({ discountCents: 0, reason: "exhausted" });
  });
  it("accepts a code within its window and below max redemptions", () => {
    const c = code({ startsAt: "2026-06-01T00:00:00Z", endsAt: "2026-07-01T00:00:00Z", minSubtotalCents: 1000, maxRedemptions: 5, redemptions: 4 });
    expect(applyDiscount(1000, c, NOW)).toEqual({ discountCents: 100 });
  });
  it("never produces a discount above a zero subtotal", () => {
    expect(applyDiscount(0, code({ type: "fixed", value: 100 }), NOW).discountCents).toBe(0);
  });
});
