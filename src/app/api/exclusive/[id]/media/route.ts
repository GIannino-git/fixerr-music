import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { hasTierAccess } from "@/lib/membership";

/** Member media: entitlement checked server-side (and by RLS), then a short-lived signed URL. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const supabase = await createSupabaseServerClient();
  const svc = createSupabaseServiceClient();
  if (!supabase || !svc) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  // Read through the user's RLS-bound client: returns nothing if the tier is insufficient.
  const { data } = await supabase.from("exclusive_content").select("media_path, required_tier").eq("id", id).maybeSingle();
  if (!data?.media_path || !hasTierAccess(user.tier, data.required_tier)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { data: signed } = await svc.storage.from("member-media").createSignedUrl(data.media_path, 300);
  if (!signed) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.redirect(signed.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
