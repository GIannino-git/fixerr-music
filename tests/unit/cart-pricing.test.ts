import { describe, expect, it } from "vitest";
import { priceCart } from "@/lib/cart-pricing";
import type { Beat, BeatLicense, Product } from "@/lib/content/types";
import type { CheckoutLine } from "@/lib/validation/schemas";
import type { DiscountCode } from "@/lib/pricing";

const products: Product[] = [
  {
    id: "p-tee", slug: "tee", name: "Tee", category: "tshirt", description: "", images: [], priceUsdCents: 2500,
    variants: [
      { id: "tee-m", name: "M", sku: "T-M", stock: 5 },
      { id: "tee-l", name: "L", sku: "T-L", stock: 0 },
      { id: "tee-xl", name: "XL", sku: "T-XL", stock: 3, priceUsdCents: 2800 },
    ],
    limitedEdition: false, digital: false, active: true,
  },
  {
    id: "p-pack", slug: "pack", name: "Sample pack", category: "digital", description: "", images: [], priceUsdCents: 1500,
    variants: [{ id: "pack-std", name: "Standard", sku: "PK", stock: 0 }],
    limitedEdition: false, digital: true, active: true,
  },
  {
    id: "p-old", slug: "old", name: "Old cap", category: "cap", description: "", images: [], priceUsdCents: 1000,
    variants: [{ id: "old-1", name: "One size", sku: "C", stock: 10 }],
    limitedEdition: false, digital: false, active: false,
  },
];

const licenses: BeatLicense[] = [
  { id: "lic-mp3", key: "basic_mp3", name: "Basic", deliverables: "", terms: "", isExclusive: false, active: true },
  { id: "lic-wav", key: "premium_wav", name: "Premium", deliverables: "", terms: "", isExclusive: false, active: true },
  { id: "lic-excl", key: "exclusive", name: "Exclusive", deliverables: "", terms: "", isExclusive: true, active: true },
  { id: "lic-off", key: "trackout", name: "Trackout", deliverables: "", terms: "", isExclusive: false, active: false },
];

const beat = (over: Partial<Beat> = {}): Beat => ({
  id: "b1", slug: "b1", title: "Island Heat", bpm: 100, musicalKey: "Am", genre: "afro", mood: "warm", producer: "FIXERR",
  status: "available",
  prices: [
    { licenseId: "lic-mp3", priceUsdCents: 3000 },
    { licenseId: "lic-wav", priceUsdCents: 5000 },
    { licenseId: "lic-excl", priceUsdCents: 50000 },
    { licenseId: "lic-off", priceUsdCents: 9000 },
  ],
  ...over,
});
const beats: Beat[] = [beat(), beat({ id: "b-sold", title: "Sold", status: "sold_exclusive" }), beat({ id: "b-hidden", title: "Hidden", status: "hidden" })];

const settings = { shipping: { localPickup: true, localPickupAddress: "x", localDeliveryUsd: 7.5, internationalShippingUsd: 25, shipsInternationally: true } };

type Fulfillment = "pickup" | "local_delivery" | "international";
function run(lines: CheckoutLine[], opts: { fulfillment?: Fulfillment; discount?: DiscountCode | null; settings?: typeof settings } = {}) {
  return priceCart({ lines, products, beats, licenses, fulfillment: opts.fulfillment ?? "pickup", settings: opts.settings ?? settings, discount: opts.discount ?? null });
}
const p = (id: string, quantity = 1, extra: Record<string, unknown> = {}) => ({ kind: "product", id, quantity, ...extra }) as CheckoutLine;
const b = (id: string, licenseId: string | undefined, quantity = 1) => ({ kind: "beat", id, licenseId, quantity }) as CheckoutLine;

describe("priceCart: catalogue resolution", () => {
  it("prices from the catalogue and ignores any client-supplied price fields", () => {
    const r = run([p("tee-m", 2, { priceUsdCents: 1, unitUsdCents: 1, lineUsdCents: 1 })]);
    expect(r.errors).toEqual([]);
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ kind: "product", refId: "tee-m", unitUsdCents: 2500, quantity: 2, lineUsdCents: 5000, digital: false });
    expect(r.subtotalUsdCents).toBe(5000);
    expect(r.totalUsdCents).toBe(5000);
  });
  it("uses a variant price override when present", () => {
    const r = run([p("tee-xl", 1)]);
    expect(r.items[0].unitUsdCents).toBe(2800);
  });
  it("rejects unknown items and inactive products", () => {
    const r = run([p("nope"), p("old-1"), b("no-beat", "lic-mp3")]);
    expect(r.items).toEqual([]);
    expect(r.errors).toHaveLength(3);
    expect(r.errors[0]).toMatch(/no longer available \(nope\)/);
    expect(r.errors[1]).toMatch(/no longer available \(old-1\)/);
    expect(r.errors[2]).toMatch(/Beat licence no longer available/);
    expect(r.totalUsdCents).toBe(0);
  });
  it("does not resolve a product line by product id (only variant id)", () => {
    expect(run([p("p-tee")]).items).toEqual([]);
  });
});

describe("priceCart: stock and quantity", () => {
  it("rejects zero-stock variants", () => {
    const r = run([p("tee-l", 1)]);
    expect(r.items).toEqual([]);
    expect(r.errors[0]).toMatch(/only 0 left/);
  });
  it("rejects quantity above stock, accepts quantity equal to stock", () => {
    expect(run([p("tee-m", 6)]).errors[0]).toMatch(/only 5 left/);
    expect(run([p("tee-m", 5)]).subtotalUsdCents).toBe(12500);
  });
  it("rejects huge quantities", () => {
    const r = run([p("tee-m", 1e9)]);
    expect(r.items).toEqual([]);
    expect(r.errors).toHaveLength(1);
  });
  it("digital products ignore stock and are always quantity 1", () => {
    const r = run([p("pack-std", 7)]);
    expect(r.errors).toEqual([]);
    expect(r.items[0]).toMatchObject({ quantity: 1, lineUsdCents: 1500, digital: true });
  });

  // BUG: priceCart trusts line.quantity. Values of 0 or below pass the stock check
  // (stock < 0 is false) and produce zero/negative lines that reduce the subtotal.
  // checkoutLineSchema (int, 1..20) guards the action today, but the "authoritative"
  // pricer itself does not. Evidence: src/lib/cart-pricing.ts:50-53.
  it("FIXED: rejects a zero quantity line", () => {
    const r = run([p("tee-m", 0)]);
    expect(r.items).toEqual([]);
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it("FIXED: rejects a negative quantity line (would make subtotal negative)", () => {
    const r = run([p("tee-m", 2), p("tee-xl", -3)]);
    expect(r.subtotalUsdCents).toBeGreaterThanOrEqual(5000);
    expect(r.items.every((i) => i.lineUsdCents > 0)).toBe(true);
  });
  it("FIXED: rejects a non-integer quantity (produces fractional cents)", () => {
    const r = run([p("tee-m", 1.5)]);
    expect(Number.isInteger(r.subtotalUsdCents)).toBe(true);
    expect(r.items).toEqual([]);
  });
  it("regression: a negative line is rejected and does not lower the subtotal", () => {
    const r = run([p("tee-m", 2), p("tee-xl", -3)]);
    expect(r.subtotalUsdCents).toBe(5000);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  // BUG: duplicate lines for the same variant are stock-checked independently, so
  // two lines of 5 each pass against stock 5 (oversell). src/lib/cart-pricing.ts:50.
  it("FIXED: duplicate product lines are checked against stock cumulatively", () => {
    const r = run([p("tee-m", 5), p("tee-m", 5)]);
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it("duplicate product lines within stock are both priced", () => {
    const r = run([p("tee-m", 2), p("tee-m", 1)]);
    expect(r.subtotalUsdCents).toBe(7500);
  });
});

describe("priceCart: beats and exclusive licences", () => {
  it("prices a beat licence from the beat price list, quantity forced to 1", () => {
    const r = run([b("b1", "lic-wav", 4)]);
    expect(r.errors).toEqual([]);
    expect(r.items[0]).toMatchObject({ kind: "beat", refId: "b1", licenseId: "lic-wav", unitUsdCents: 5000, quantity: 1, lineUsdCents: 5000, digital: true });
  });
  it("rejects missing licence id, inactive licence, sold-exclusive and hidden beats", () => {
    const r = run([b("b1", undefined), b("b1", "lic-off"), b("b-sold", "lic-mp3"), b("b-hidden", "lic-mp3"), b("b1", "lic-unknown")]);
    expect(r.items).toEqual([]);
    expect(r.errors).toHaveLength(5);
  });
  it("de-duplicates repeated non-exclusive lines for the same licence", () => {
    const r = run([b("b1", "lic-mp3"), b("b1", "lic-mp3")]);
    expect(r.items).toHaveLength(1);
    expect(r.subtotalUsdCents).toBe(3000);
    expect(r.errors).toEqual([]);
  });
  it("allows two different non-exclusive licences of the same beat", () => {
    const r = run([b("b1", "lic-mp3"), b("b1", "lic-wav")]);
    expect(r.items).toHaveLength(2);
    expect(r.errors).toEqual([]);
  });
  it("an exclusive licence can only be bought once per cart", () => {
    const r = run([b("b1", "lic-excl"), b("b1", "lic-excl")]);
    expect(r.items).toHaveLength(1);
    expect(r.errors.some((e) => /only be purchased once/.test(e))).toBe(true);
  });
  it("exclusive cannot be combined with another licence of the same beat (either order)", () => {
    for (const lines of [[b("b1", "lic-mp3"), b("b1", "lic-excl")], [b("b1", "lic-excl"), b("b1", "lic-wav")]]) {
      const r = run(lines);
      expect(r.errors).toContain("An exclusive licence cannot be combined with other licences for the same beat");
    }
  });
});

describe("priceCart: fulfilment and shipping", () => {
  it("pickup is free when local pickup is enabled", () => {
    const r = run([p("tee-m")], { fulfillment: "pickup" });
    expect(r.shippingUsdCents).toBe(0);
    expect(r.errors).toEqual([]);
  });
  it("pickup errors when disabled", () => {
    const r = run([p("tee-m")], { settings: { shipping: { ...settings.shipping, localPickup: false } } });
    expect(r.errors).toContain("Local pickup is not available");
  });
  it("local delivery adds the configured fee in cents", () => {
    const r = run([p("tee-m")], { fulfillment: "local_delivery" });
    expect(r.shippingUsdCents).toBe(750);
    expect(r.totalUsdCents).toBe(3250);
  });
  it("international shipping adds the fee and errors when not offered", () => {
    expect(run([p("tee-m")], { fulfillment: "international" }).shippingUsdCents).toBe(2500);
    const r = run([p("tee-m")], { fulfillment: "international", settings: { shipping: { ...settings.shipping, shipsInternationally: false } } });
    expect(r.errors).toContain("International shipping is not available");
  });
  it("digital-only carts are never charged shipping", () => {
    const r = run([b("b1", "lic-mp3"), p("pack-std")], { fulfillment: "international", settings: { shipping: { ...settings.shipping, shipsInternationally: false } } });
    expect(r.shippingUsdCents).toBe(0);
    expect(r.errors).toEqual([]);
  });
  // Regression: shipping = dollars * 100 used to yield 114.99999999999999 for 1.15 (fixed with Math.round).
  it("shipping fee in cents is always an integer", () => {
    const r = run([p("tee-m")], { fulfillment: "local_delivery", settings: { shipping: { ...settings.shipping, localDeliveryUsd: 1.15 } } });
    expect(Number.isInteger(r.shippingUsdCents)).toBe(true);
  });
});

describe("priceCart: discounts", () => {
  const ten: DiscountCode = { code: "TEN", type: "percent", value: 10, active: true };
  it("applies a discount to the subtotal (not shipping)", () => {
    const r = run([p("tee-m", 2)], { fulfillment: "local_delivery", discount: ten });
    expect(r.discountUsdCents).toBe(500);
    expect(r.totalUsdCents).toBe(5000 - 500 + 750);
  });
  it("fixed discount larger than subtotal gives a total of shipping only, never negative", () => {
    const r = run([p("tee-m")], { fulfillment: "local_delivery", discount: { code: "BIG", type: "fixed", value: 100000, active: true } });
    expect(r.discountUsdCents).toBe(2500);
    expect(r.totalUsdCents).toBe(750);
  });
  it("reports a rejected discount code", () => {
    const r = run([p("tee-m")], { discount: { ...ten, active: false } });
    expect(r.discountUsdCents).toBe(0);
    expect(r.errors).toContain("Discount code not applied (inactive)");
    expect(run([p("tee-m")], { discount: { ...ten, minSubtotalCents: 99999 } }).errors).toContain("Discount code not applied (minimum not met)");
  });
  it("empty cart totals zero", () => {
    expect(run([], { discount: ten })).toMatchObject({ items: [], subtotalUsdCents: 0, totalUsdCents: 0 });
  });
});
