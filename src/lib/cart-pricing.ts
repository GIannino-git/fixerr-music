import type { Beat, BeatLicense, Product } from "@/lib/content/types";
import type { CheckoutLine } from "@/lib/validation/schemas";
import { applyDiscount, type DiscountCode } from "@/lib/pricing";
import { canPurchase } from "@/lib/beats";
import type { SiteSettings } from "@/config/site";

export type PricedItem = {
  kind: "product" | "beat";
  refId: string;
  licenseId?: string;
  name: string;
  variantName?: string;
  unitUsdCents: number;
  quantity: number;
  lineUsdCents: number;
  digital: boolean;
};

export type PricedCart = {
  items: PricedItem[];
  subtotalUsdCents: number;
  shippingUsdCents: number;
  discountUsdCents: number;
  totalUsdCents: number;
  errors: string[];
};

/**
 * Authoritative server-side pricing. Client-supplied prices are never used:
 * every line is resolved against the catalogue, stock and licence rules.
 */
export function priceCart(input: {
  lines: CheckoutLine[];
  products: Product[];
  beats: Beat[];
  licenses: BeatLicense[];
  fulfillment: "pickup" | "local_delivery" | "international";
  settings: Pick<SiteSettings, "shipping">;
  discount: DiscountCode | null;
}): PricedCart {
  const errors: string[] = [];
  const items: PricedItem[] = [];
  const seenExclusive = new Set<string>();
  // B1: quantities must be whole numbers 1–99. B2 / SEC-05: stock is checked per variant across all lines.
  const qtyByVariant = new Map<string, number>();
  for (const line of input.lines) {
    if (line.kind === "product" && Number.isSafeInteger(line.quantity) && line.quantity >= 1) {
      qtyByVariant.set(line.id, (qtyByVariant.get(line.id) ?? 0) + line.quantity);
    }
  }

  for (const line of input.lines) {
    if (line.kind === "product") {
      const product = input.products.find((p) => p.active && p.variants.some((v) => v.id === line.id));
      const variant = product?.variants.find((v) => v.id === line.id);
      if (!product || !variant) { errors.push(`Item no longer available (${line.id})`); continue; }
      if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) { errors.push(`${product.name}: invalid quantity`); continue; }
      if (!product.digital && variant.stock < (qtyByVariant.get(variant.id) ?? line.quantity)) { errors.push(`${product.name} (${variant.name}): only ${variant.stock} left`); continue; }
      const unit = variant.priceUsdCents ?? product.priceUsdCents;
      const qty = product.digital ? 1 : line.quantity;
      items.push({ kind: "product", refId: variant.id, name: product.name, variantName: variant.name, unitUsdCents: unit, quantity: qty, lineUsdCents: unit * qty, digital: product.digital });
    } else {
      const beat = input.beats.find((b) => b.id === line.id);
      if (!beat || !line.licenseId || !canPurchase(beat, line.licenseId, input.licenses)) { errors.push(`Beat licence no longer available (${line.id})`); continue; }
      const license = input.licenses.find((l) => l.id === line.licenseId)!;
      if (license.isExclusive) {
        if (seenExclusive.has(beat.id)) { errors.push(`${beat.title}: exclusive licence can only be purchased once`); continue; }
        seenExclusive.add(beat.id);
      }
      if (items.some((i) => i.kind === "beat" && i.refId === beat.id && i.licenseId === line.licenseId)) continue; // de-duplicate
      const price = beat.prices.find((p) => p.licenseId === line.licenseId)!.priceUsdCents;
      items.push({ kind: "beat", refId: beat.id, licenseId: license.id, name: `${beat.title} — ${license.name} licence`, unitUsdCents: price, quantity: 1, lineUsdCents: price, digital: true });
    }
  }
  // An exclusive licence purchase cannot be combined with other licences of the same beat.
  for (const id of seenExclusive) {
    if (items.filter((i) => i.kind === "beat" && i.refId === id).length > 1) errors.push("An exclusive licence cannot be combined with other licences for the same beat");
  }

  const subtotal = items.reduce((s, i) => s + i.lineUsdCents, 0);
  const needsShipping = items.some((i) => !i.digital);
  let shipping = 0;
  if (needsShipping) {
    if (input.fulfillment === "pickup" && !input.settings.shipping.localPickup) errors.push("Local pickup is not available");
    if (input.fulfillment === "local_delivery") shipping = Math.round(input.settings.shipping.localDeliveryUsd * 100);
    if (input.fulfillment === "international") {
      if (!input.settings.shipping.shipsInternationally) errors.push("International shipping is not available");
      shipping = Math.round(input.settings.shipping.internationalShippingUsd * 100);
    }
  }
  const { discountCents, reason } = applyDiscount(subtotal, input.discount);
  if (input.discount && reason) errors.push(`Discount code not applied (${reason.replace(/_/g, " ")})`);
  return { items, subtotalUsdCents: subtotal, shippingUsdCents: shipping, discountUsdCents: discountCents, totalUsdCents: Math.max(0, subtotal - discountCents + shipping), errors };
}
