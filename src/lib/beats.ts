import type { Beat, BeatLicense } from "@/lib/content/types";

/**
 * Exclusive licence rule: once an exclusive licence is sold (status
 * sold_exclusive), NO further licences of any kind may be sold. While an
 * exclusive sale is pending payment the beat is reserved (the database
 * function `reserve_beat_exclusive` locks the row inside the order transaction).
 * Whether previously-sold non-exclusive licences remain valid is governed by
 * the approved licensing terms (pending legal review).
 */
export function purchasableLicenses(beat: Beat, licenses: BeatLicense[]) {
  if (beat.status !== "available") return [];
  return beat.prices
    .map((p) => ({ license: licenses.find((l) => l.id === p.licenseId && l.active), priceUsdCents: p.priceUsdCents }))
    .filter((x): x is { license: BeatLicense; priceUsdCents: number } => Boolean(x.license));
}

export function canPurchase(beat: Beat, licenseId: string, licenses: BeatLicense[]): boolean {
  return purchasableLicenses(beat, licenses).some((x) => x.license.id === licenseId);
}
