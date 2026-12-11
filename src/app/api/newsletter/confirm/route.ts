import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const url = new URL("/", req.url);
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.redirect(new URL("/?newsletter=invalid", url));
  const svc = createSupabaseServiceClient();
  if (!svc) return NextResponse.redirect(new URL("/?newsletter=unavailable", url));
  const { data } = await svc.from("newsletter_subscribers").update({ status: "subscribed", confirmed_at: new Date().toISOString(), confirm_token: null }).eq("confirm_token", token).select("id").maybeSingle();
  return NextResponse.redirect(new URL(data ? "/?newsletter=confirmed" : "/?newsletter=invalid", url));
}
