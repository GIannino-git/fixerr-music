"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getResource } from "@/lib/admin/resources";
import { coerceField } from "@/lib/admin/coerce";
import { audit } from "@/lib/audit";
import { canTransition, type BookingStatus, bookingStatuses } from "@/lib/booking";
import { pickWinners } from "@/lib/giveaway";
import { canGrant, staffRoles } from "@/lib/rbac";
import { hasRecentMfa } from "@/lib/security/session";
import { settingRule } from "@/lib/admin/settings-schema";
import { cleanText } from "@/lib/security/sanitize";
import { youtubeId } from "@/lib/utils";

/** SEC-12: log database details server-side; show staff a generic message. */
function dbFailure(scope: string, error: { code?: string; message?: string }): AdminState {
  console.error(`[${scope}] database error`, { code: error.code, message: error.message });
  return { ok: false, message: error.code === "42501" ? "Permission denied by database policy." : "The change could not be saved." };
}

export type AdminState = { ok: boolean; message: string; errors?: Record<string, string> } | null;

/**
 * All admin writes: (1) explicit server-side permission check, (2) user's own
 * RLS-bound client (database enforces has_permission() again), (3) audit log.
 */
export async function saveResource(resourceKey: string, id: string | null, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const def = getResource(resourceKey);
  if (!def || def.readOnly) return { ok: false, message: "Unknown resource" };
  let user;
  try { user = await assertPermission(def.permission); } catch { return { ok: false, message: "You do not have permission to do this." }; }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };

  const row: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const f of def.fields) {
    const { value, error } = coerceField(f, formData.get(f.name));
    if (error) errors[f.name] = error;
    else row[f.name] = value;
  }
  if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields.", errors };
  if ("youtube_id" in row && row.youtube_id) row.youtube_id = youtubeId(String(row.youtube_id)) ?? row.youtube_id;
  if (def.key === "giveaways" && row.status === "published") {
    const { data: existing } = id ? await supabase.from("giveaways").select("rules_approved_at").eq("id", id).maybeSingle() : { data: null };
    if (!existing?.rules_approved_at) return { ok: false, message: "Rules must be approved by an administrator before publishing.", errors: { status: "Approve the rules first" } };
  }

  const q = id ? supabase.from(def.table).update(row).eq("id", id).select("id").single() : supabase.from(def.table).insert(row).select("id").single();
  const { data, error } = await q;
  if (error) {
    const msg = error.code === "23505" ? "A record with this unique value (slug/code/key) already exists." : error.code === "42501" ? "Permission denied by database policy." : "Save failed. Check the values and try again.";
    return { ok: false, message: msg };
  }
  await audit({ actorId: user.id, action: id ? "update" : "create", entity: def.table, entityId: data.id, details: { fields: Object.keys(row) } });
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/${def.key}/${data.id}?saved=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteResource(resourceKey: string, id: string) {
  const def = getResource(resourceKey);
  if (!def || !def.allowDelete) throw new Error("Delete not allowed");
  const user = await assertPermission(def.permission);
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Database not configured");
  const { error } = await supabase.from(def.table).delete().eq("id", id);
  if (error) { dbFailure("admin", error); throw new Error("The change could not be saved."); }
  await audit({ actorId: user.id, action: "delete", entity: def.table, entityId: id });
  revalidatePath("/", "layout");
  redirect(`/admin/${def.key}?deleted=1`);
}

export async function changeBookingStatus(bookingId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await assertPermission("bookings.manage").catch(() => null);
  if (!user) return { ok: false, message: "Permission denied" };
  const to = String(formData.get("status")) as BookingStatus;
  const note = cleanText(String(formData.get("note") ?? ""), 2000);
  const quoted = formData.get("quoted_amount_usd");
  if (!bookingStatuses.includes(to)) return { ok: false, message: "Invalid status" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  const { data: b } = await supabase.from("bookings").select("status").eq("id", bookingId).single();
  if (!b) return { ok: false, message: "Booking not found" };
  if (!canTransition(b.status as BookingStatus, to)) return { ok: false, message: `Cannot move from ${b.status} to ${to}.` };
  const patch: Record<string, unknown> = { status: to };
  if (quoted && String(quoted).trim()) patch.quoted_amount_usd_cents = Math.round(Number(quoted) * 100);
  // DB trigger also validates the transition and writes booking_status_history.
  const { error } = await supabase.from("bookings").update(patch).eq("id", bookingId);
  if (error) return dbFailure("admin", error);
  if (note) await supabase.from("booking_notes").insert({ booking_id: bookingId, author_id: user.id, note });
  await audit({ actorId: user.id, action: "booking.status", entity: "bookings", entityId: bookingId, details: { from: b.status, to } });
  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true, message: `Status changed to ${to.replace(/_/g, " ")}.` };
}

export async function addBookingNote(bookingId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await assertPermission("bookings.manage").catch(() => null);
  if (!user) return { ok: false, message: "Permission denied" };
  const note = cleanText(String(formData.get("note") ?? ""), 2000);
  if (note.length < 2) return { ok: false, message: "Write a note first." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("booking_notes").insert({ booking_id: bookingId, author_id: user.id, note });
  if (error) return dbFailure("admin", error);
  revalidatePath(`/admin/bookings/${bookingId}`);
  return { ok: true, message: "Note added." };
}

const orderStatuses = ["awaiting_payment", "paid", "processing", "ready_for_pickup", "shipped", "completed", "cancelled", "refunded"] as const;
export async function changeOrderStatus(orderNumber: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await assertPermission("orders.manage").catch(() => null);
  if (!user) return { ok: false, message: "Permission denied" };
  const status = z.enum(orderStatuses).safeParse(formData.get("status"));
  if (!status.success) return { ok: false, message: "Invalid status" };
  if (!/^[A-Z0-9-]{4,40}$/.test(orderNumber)) return { ok: false, message: "Invalid order number" };
  // AUTH-11: payment states are financial decisions (separation of duties).
  if ((status.data === "paid" || status.data === "refunded") && !user.roles.some((r) => r === "super_admin" || r === "finance_manager")) {
    return { ok: false, message: "Only Finance can mark an order paid or refunded." };
  }
  if (status.data === "refunded" && !(await hasRecentMfa(600))) return { ok: false, message: "Confirm with your authenticator code first (step-up required)." };
  const tracking = cleanText(String(formData.get("tracking") ?? ""), 200);
  const supabase = await createSupabaseServerClient();
  // set_order_payment_status / set_order_status handle side effects atomically (exclusive beats, stock release on cancel).
  const { error } = await supabase!.rpc("staff_set_order_status", { p_number: orderNumber, p_status: status.data, p_tracking: tracking || null });
  if (error) {
    console.error("[admin] staff_set_order_status failed", { code: error.code });
    return { ok: false, message: "The order could not be updated." };
  }
  await audit({ actorId: user.id, action: "order.status", entity: "orders", entityId: orderNumber, details: { status: status.data } });
  revalidatePath("/admin/orders");
  return { ok: true, message: "Order updated." };
}

export async function approveGiveawayRules(giveawayId: string) {
  const user = await assertPermission("settings.manage"); // administrators only
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("giveaways").update({ rules_approved_at: new Date().toISOString(), rules_approved_by: user.id }).eq("id", giveawayId);
  if (error) { dbFailure("admin", error); throw new Error("The change could not be saved."); }
  await supabase!.from("giveaway_audit").insert({ giveaway_id: giveawayId, actor_id: user.id, action: "rules_approved" });
  await audit({ actorId: user.id, action: "giveaway.rules_approved", entity: "giveaways", entityId: giveawayId });
  revalidatePath(`/admin/giveaways/${giveawayId}`);
}

export async function drawGiveawayWinner(giveawayId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await assertPermission("giveaways.manage").catch(() => null);
  if (!user) return { ok: false, message: "Permission denied" };
  const count = Math.min(10, Math.max(1, Number(formData.get("count") ?? 1)));
  const supabase = await createSupabaseServerClient();
  const { data: g } = await supabase!.from("giveaways").select("ends_at, rules_approved_at, status").eq("id", giveawayId).single();
  if (!g?.rules_approved_at) return { ok: false, message: "Rules not approved." };
  if (new Date(g.ends_at) > new Date()) return { ok: false, message: "The giveaway has not closed yet." };
  const { data: entries } = await supabase!.from("giveaway_entries").select("id, name").eq("giveaway_id", giveawayId).eq("disqualified", false).eq("is_winner", false);
  if (!entries?.length) return { ok: false, message: "No eligible entries." };
  const winners = pickWinners(entries, count);
  for (const w of winners) await supabase!.from("giveaway_entries").update({ is_winner: true }).eq("id", w.id);
  await supabase!.from("giveaway_audit").insert({ giveaway_id: giveawayId, actor_id: user.id, action: "winners_drawn", details: { winner_entry_ids: winners.map((w) => w.id), pool_size: entries.length } });
  await audit({ actorId: user.id, action: "giveaway.draw", entity: "giveaways", entityId: giveawayId, details: { pool: entries.length, count: winners.length } });
  revalidatePath(`/admin/giveaways/${giveawayId}`);
  return { ok: true, message: `Selected: ${winners.map((w) => w.name).join(", ")} (from ${entries.length} entries). Contact the winner, then announce.` };
}

export async function announceWinner(giveawayId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await assertPermission("giveaways.manage").catch(() => null);
  if (!user) return { ok: false, message: "Permission denied" };
  const display = cleanText(String(formData.get("display") ?? ""), 80);
  if (display.length < 2) return { ok: false, message: "Enter the public display name (e.g. first name + initial)." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("giveaways").update({ status: "winner_announced", winner_display_name: display }).eq("id", giveawayId);
  if (error) return dbFailure("admin", error);
  await supabase!.from("giveaway_audit").insert({ giveaway_id: giveawayId, actor_id: user.id, action: "winner_announced", details: { display } });
  revalidatePath("/giveaways");
  return { ok: true, message: "Winner announced." };
}

const roleChangeSchema = z.object({ userId: z.uuid(), role: z.enum(staffRoles) });

/**
 * Grant or revoke a staff role (SEC-01 / AUTH-03).
 * App layer: users.manage, canGrant() hierarchy, no self-change, MFA within the last 10 minutes.
 * Database layer: assign_role / revoke_role RPCs enforce the same matrix and the
 * last-Super-Administrator rule, so a bypass of this action still fails.
 */
async function changeStaffRole(mode: "grant" | "revoke", userId: string, formData: FormData): Promise<AdminState> {
  const parsed = roleChangeSchema.safeParse({ userId, role: formData.get("role") });
  if (!parsed.success) return { ok: false, message: "Invalid user or role." };
  // Same permission the database RPC enforces (admins.manage); the RPC also writes the audit row.
  const actor = await assertPermission("admins.manage").catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  if (parsed.data.userId === actor.id) return { ok: false, message: "You cannot change your own roles." };
  if (!canGrant(actor.roles, parsed.data.role)) return { ok: false, message: "Your role cannot grant or revoke this role." };
  if (!(await hasRecentMfa(600))) return { ok: false, message: "Confirm with your authenticator code first (step-up required)." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  const rpc = mode === "grant" ? "assign_role" : "revoke_role";
  const { error } = await supabase.rpc(rpc, { p_user_id: parsed.data.userId, p_role_key: parsed.data.role });
  if (error) {
    console.error(`[admin] ${rpc} failed`, { code: error.code, message: error.message });
    if (/last_super_admin/i.test(error.message)) return { ok: false, message: "The last active Super Administrator cannot be removed." };
    return { ok: false, message: "The role change was refused." };
  }
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${parsed.data.userId}`);
  return { ok: true, message: mode === "grant" ? "Role granted." : "Role revoked." };
}

export async function grantStaffRole(userId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  return changeStaffRole("grant", userId, formData);
}

export async function revokeStaffRole(userId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  return changeStaffRole("revoke", userId, formData);
}

export async function saveSetting(key: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  let raw: unknown;
  try { raw = JSON.parse(String(formData.get("value") ?? "null")); } catch { return { ok: false, message: "Invalid JSON" }; }
  const rule = settingRule(key, raw);
  if (!rule) return { ok: false, message: "Unknown setting" };
  const actor = await assertPermission(rule.permission).catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  const parsed = rule.schema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid value: ${parsed.error.issues.map((i) => `${i.path.join(".") || key}: ${i.message}`).slice(0, 3).join("; ")}` };
  if (rule.stepUp && !(await hasRecentMfa(600))) return { ok: false, message: "Confirm with your authenticator code first (step-up required)." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  // Object settings are partial updates (e.g. the payments form sends only two flags):
  // merge into the stored value so one form never resets another form's fields.
  let value: unknown = parsed.data;
  const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (isPlainObject(value)) {
    const { data: current } = await supabase.from("website_settings").select("value").eq("key", key).maybeSingle();
    if (isPlainObject(current?.value)) value = { ...current.value, ...value };
  }
  const { error } = await supabase.from("website_settings").upsert({ key, value, updated_by: actor.id });
  if (error) {
    console.error("[admin] saveSetting failed", { key, code: error.code });
    return { ok: false, message: "The setting could not be saved." };
  }
  await audit({ actorId: actor.id, action: "settings.update", entity: "website_settings", entityId: key });
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}
