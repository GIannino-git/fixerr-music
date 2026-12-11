import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";

/**
 * Secure digital delivery: verifies ownership + paid status on the server,
 * then redirects to a 60-second signed URL in the PRIVATE `downloads` bucket.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await ctx.params;
  if (!z.uuid().safeParse(itemId).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const svc = createSupabaseServiceClient();
  if (!svc) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data: item } = await svc
    .from("order_items")
    .select("id, digital, orders!inner(user_id, status)")
    .eq("id", itemId)
    .maybeSingle();
  const order = (item as unknown as { orders: { user_id: string; status: string } } | null)?.orders;
  if (!item || !item.digital || !order || order.user_id !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!["paid", "processing", "completed", "ready_for_pickup", "shipped"].includes(order.status)) return NextResponse.json({ error: "payment_required" }, { status: 402 });
  // Counts the download against the entitlement's cap and expiry; null = no remaining entitlement.
  const { data: filePath, error: regError } = await svc.rpc("register_download", { p_order_item_id: itemId, p_user_id: user.id });
  if (regError) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (typeof filePath !== "string" || !filePath) return NextResponse.json({ error: "download_limit_reached_or_expired" }, { status: 403 });
  const { data: signed, error } = await svc.storage.from("downloads").createSignedUrl(filePath, 60, { download: true });
  if (error || !signed) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  await audit({ actorId: user.id, action: "download.issued", entity: "order_items", entityId: itemId });
  return NextResponse.redirect(signed.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
