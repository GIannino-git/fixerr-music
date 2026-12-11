export type Currency = "USD" | "XCG";

/** All prices are stored as integer cents in USD. XCG is derived from the configured peg rate. */
export function convertCents(usdCents: number, currency: Currency, xcgPerUsd: number): number {
  if (currency === "USD") return Math.round(usdCents);
  return Math.round(usdCents * xcgPerUsd);
}

export function formatMoney(cents: number, currency: Currency): string {
  const amount = cents / 100;
  if (currency === "XCG") {
    // Intl may not know the ISO code XCG on all runtimes; format manually.
    return `XCG ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return amount.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function formatPrice(usdCents: number, currency: Currency, xcgPerUsd: number): string {
  return formatMoney(convertCents(usdCents, currency, xcgPerUsd), currency);
}

export type DiscountCode = {
  code: string;
  type: "percent" | "fixed";
  /** percent: 1–100, fixed: USD cents */
  value: number;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  minSubtotalCents?: number | null;
  maxRedemptions?: number | null;
  redemptions?: number;
};

export function applyDiscount(subtotalCents: number, discount: DiscountCode | null, now = new Date()): { discountCents: number; reason?: string } {
  if (!discount) return { discountCents: 0 };
  if (!discount.active) return { discountCents: 0, reason: "inactive" };
  if (discount.startsAt && new Date(discount.startsAt) > now) return { discountCents: 0, reason: "not_started" };
  if (discount.endsAt && new Date(discount.endsAt) < now) return { discountCents: 0, reason: "expired" };
  if (discount.minSubtotalCents && subtotalCents < discount.minSubtotalCents) return { discountCents: 0, reason: "minimum_not_met" };
  if (discount.maxRedemptions != null && (discount.redemptions ?? 0) >= discount.maxRedemptions) return { discountCents: 0, reason: "exhausted" };
  const raw = discount.type === "percent" ? Math.round((subtotalCents * Math.min(Math.max(discount.value, 0), 100)) / 100) : Math.max(discount.value, 0);
  return { discountCents: Math.min(raw, subtotalCents) };
}
