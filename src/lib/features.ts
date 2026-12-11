import "server-only";
import { notFound } from "next/navigation";
import type { FeatureKey } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";

/** Disabled commercial modules respond 404 (server-side), not just hidden links. */
export async function requireFeature(key: FeatureKey) {
  const s = await getSiteSettings();
  if (!s.features[key]) notFound();
  return s;
}
