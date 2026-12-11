import { NextResponse, type NextRequest } from "next/server";
import { checkStaff } from "@/lib/auth";
import { getResource } from "@/lib/admin/resources";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { csvCell } from "@/lib/security/sanitize";
import { audit } from "@/lib/audit";
import { log } from "@/lib/log";

/** Resources that may be exported, and the columns included (no free-text bodies, no IP data). */
const exportColumns: Record<string, string[]> = {
  newsletter_subscribers: ["email", "status", "locale", "created_at"],
  contact_messages: ["name", "email", "subject", "status", "created_at"],
  customers: ["email", "display_name", "status", "created_at"],
};
const MAX_ROWS = 10_000;

/**
 * CSV export of personal data. Same permission as viewing the list (RLS applies too,
 * because the user's own client is used), staff AAL2 via checkStaff, and every export
 * is written to the security log.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ resource: string }> }) {
  const { resource } = await ctx.params;
  const def = getResource(resource);
  const columns = exportColumns[resource];
  if (!def || !columns) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const check = await checkStaff(def.permission);
  if (!check.ok) return NextResponse.json({ error: check.reason }, { status: check.reason === "unauthenticated" ? 401 : check.reason === "not_configured" ? 503 : 403 });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data, error } = await supabase.from(def.table).select(columns.join(",")).order("created_at", { ascending: false }).limit(MAX_ROWS);
  if (error) {
    log.error("export", "query_failed", { resource, code: error.code });
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const csv = [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))].join("\r\n");
  // Personal-data exports must be logged: fail closed if the security log cannot be written.
  const logged = await audit({ actorId: check.user.id, action: "data.exported", entity: def.table, entityId: resource, details: { rows: rows.length } });
  if (!logged) return NextResponse.json({ error: "audit_unavailable" }, { status: 503 });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${resource}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
