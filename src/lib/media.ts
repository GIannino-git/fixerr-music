import "server-only";
import { cache } from "react";
import { defaultMedia, type MediaSlots } from "@/config/media";
import { contentSource } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Media slots: code defaults overridden by website_settings key "media". */
export const getMedia = cache(async (): Promise<MediaSlots> => {
  if (contentSource() === "demo") return defaultMedia;
  const s = await createSupabaseServerClient();
  if (!s) return defaultMedia;
  const { data } = await s.from("website_settings").select("value").eq("key", "media").maybeSingle();
  return { ...defaultMedia, ...((data?.value as Partial<MediaSlots>) ?? {}) };
});
