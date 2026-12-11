/**
 * HTTP-level role matrix against the LOCAL Supabase stack (PostgREST + Auth + Storage).
 * Every actor is a throwaway user created by this run and deleted in afterAll.
 * Staff reach aal2 through real TOTP enrolment + verification (RFC 6238 computed locally).
 *
 * Contract: docs/ROLE_PERMISSION_MATRIX.md and src/lib/rbac.ts (imported read-only).
 */
import { randomBytes } from "node:crypto";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rolePermissions, type Permission, type StaffRole } from "@/lib/rbac";
import { assertUuids, Harness, runId, sha256Hex, type Actor } from "./helpers/harness";

const h = new Harness();
const STAFF: StaffRole[] = ["super_admin", "admin", "content_manager", "booking_manager", "store_manager", "finance_manager"];
const PRIVATE_BUCKETS = ["downloads", "member-media", "private-uploads"] as const;
const OBJECT_PATH = `qa/${runId}/probe.pdf`;
const VIP_RELEASE_ID = "00000000-0000-4000-a000-000000000103"; // seed: published, visibility 'vip'

type Res<T = unknown> = { data: T | null; error: PostgrestError | null };

// ---------------------------------------------------------------------------
// Fixture state
// ---------------------------------------------------------------------------
const A = {} as Record<
  "regA" | "regB" | "vip" | "suspendee" | "target" | "invitee" | StaffRole,
  Actor
>;
const staffAal1 = {} as Record<StaffRole, SupabaseClient>; // fresh password login AFTER enrolment (aal1, nextLevel aal2)
const createdOrderIds: string[] = [];
const createdBookingIds: string[] = [];
const createdProductIds: string[] = [];
const signupUserIds: string[] = [];
let cleanSuperAdminState = false;
let physical = { productId: "", variantId: "", price: 2500 };
let digital = { productId: "", variantId: "", price: 900 };
const orders = {} as Record<"aDigital" | "bDigital" | "p1" | "p2" | "p3", { id: string; number: string; total: number }>;
const bookings = {} as Record<"a" | "b", string>;
const addresses = {} as Record<"a" | "b" | "suspendee", string>;
let privateSettingKey = "";

const orderNumber = () => `FX-2026-${randomBytes(4).toString("hex").toUpperCase()}`;

async function createOrder(user: Actor | null, item: { variantId: string; price: number }): Promise<{ id: string; number: string; total: number }> {
  const number = orderNumber();
  const { data, error } = await h.admin.rpc("create_order", {
    p_order: {
      number,
      user_id: user?.id ?? null,
      email: user?.email ?? `qa+guest-${runId}@example.test`,
      customer_name: "QA Test",
      fulfillment: "pickup",
      currency: "USD",
      items: [{ kind: "product", ref_id: item.variantId, quantity: 1, unit_usd_cents: item.price }],
      subtotal_usd_cents: item.price,
      discount_usd_cents: 0,
      shipping_usd_cents: 0,
      total_usd_cents: item.price,
      total_cents: item.price,
    },
  });
  if (error) throw new Error(`create_order fixture failed: ${error.code} ${error.message}`);
  const o = data as { order_id: string; number: string; total_cents: number };
  createdOrderIds.push(o.order_id);
  return { id: o.order_id, number: o.number, total: o.total_cents };
}

async function pay(o: { number: string; total: number }, eventId: string, status = "paid", amount = o.total) {
  return h.admin.rpc("set_order_payment_status", {
    p_number: o.number, p_status: status, p_provider: "manual", p_provider_event_id: eventId,
    p_amount_cents: amount, p_currency: "USD", p_raw: { qa: runId },
  }) as unknown as Promise<Res<{ status: string; reason: string | null; order_status: string | null }>>;
}

function expectDenied(res: Res, message?: RegExp): void {
  expect(res.error, "expected the request to be refused").not.toBeNull();
  if (message) expect(res.error?.message ?? "").toMatch(message);
}

/** Rows returned, treating a privilege error as "no rows" (anon has no grant on some tables). */
function rowsOf(res: Res): unknown[] {
  if (res.error) return [];
  return (res.data as unknown[] | null) ?? [];
}

const can = (role: StaffRole, p: Permission) => (rolePermissions[role] as readonly Permission[]).includes(p);

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------
beforeAll(async () => {
  // Precondition for the last-super-admin checks: no pre-existing active super_admin.
  const { data: existing, error: exErr } = await h.admin.from("user_roles").select("user_id").eq("role_key", "super_admin");
  if (exErr) throw new Error(`precheck failed: ${exErr.message}`);
  cleanSuperAdminState = (existing ?? []).length === 0;

  for (const label of ["regA", "regB", "vip", "suspendee", "target", "invitee"] as const) A[label] = await h.createUser(label);
  for (const role of STAFF) A[role] = await h.createUser(role);

  // 1. First super_admin through the provisioning RPC (service role), exactly like scripts/provision-admin.mjs.
  const prov = await h.admin.rpc("provision_super_admin", { p_email: A.super_admin.email, p_force: !cleanSuperAdminState });
  if (prov.error) throw new Error(`provision_super_admin failed: ${prov.error.message}`);
  await h.mfa(A.super_admin);

  // 2. The super_admin's own aal2 session grants every other staff role.
  for (const role of STAFF.filter((r) => r !== "super_admin")) {
    const { error } = await A.super_admin.client.rpc("assign_role", { p_user_id: A[role].id, p_role_key: role });
    if (error) throw new Error(`assign_role(${role}) by super_admin failed: ${error.code} ${error.message}`);
    await h.mfa(A[role]);
  }
  for (const role of STAFF) staffAal1[role] = await h.freshAal1(A[role]);

  // 3. VIP: active subscription to the seeded vip plan (service role; never assigned as a role).
  const { data: plan } = await h.admin.from("membership_plans").select("id").eq("key", "vip").single();
  const sub = await h.admin.from("subscriptions").insert({
    user_id: A.vip.id, plan_id: (plan as { id: string }).id, status: "active",
    current_period_start: new Date(Date.now() - 86_400_000).toISOString(),
    current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  });
  if (sub.error) throw new Error(`subscription fixture failed: ${sub.error.message}`);

  // 4. Catalogue fixtures (service role).
  const mkProduct = async (kind: "t" | "d", price: number) => {
    const p = await h.admin.from("products").insert({
      slug: `qa-${runId}-fixture-${kind}`, name: `[QA fixture] ${kind === "t" ? "Tee" : "Download"}`,
      category: kind === "t" ? "tshirt" : "digital", price_usd_cents: price, active: true,
      digital: kind === "d", file_path: kind === "d" ? `qa/${runId}/fixture.zip` : null,
    }).select("id").single();
    if (p.error) throw new Error(`product fixture failed: ${p.error.message}`);
    const productId = (p.data as { id: string }).id;
    createdProductIds.push(productId);
    const v = await h.admin.from("product_variants").insert({ product_id: productId, name: "One", sku: `QA-${runId.toUpperCase()}-${kind.toUpperCase()}` }).select("id").single();
    if (v.error) throw new Error(`variant fixture failed: ${v.error.message}`);
    const variantId = (v.data as { id: string }).id;
    if (kind === "t") {
      const inv = await h.admin.from("inventory").insert({ variant_id: variantId, quantity: 50 });
      if (inv.error) throw new Error(`inventory fixture failed: ${inv.error.message}`);
    }
    return { productId, variantId, price };
  };
  physical = await mkProduct("t", 2500);
  digital = await mkProduct("d", 900);

  // 5. Orders through create_order; digital orders paid -> digital_downloads rows for A and B.
  orders.aDigital = await createOrder(A.regA, digital);
  orders.bDigital = await createOrder(A.regB, digital);
  for (const o of [orders.aDigital, orders.bDigital]) {
    const r = await pay(o, `qa-${runId}-fixture-${o.number}`);
    if (r.error || r.data?.status !== "processed") throw new Error(`fixture payment failed: ${r.error?.message ?? JSON.stringify(r.data)}`);
  }
  orders.p1 = await createOrder(A.regA, physical);
  orders.p2 = await createOrder(A.regA, physical);
  orders.p3 = await createOrder(A.regA, physical);

  // 6. Bookings (no client insert path exists; service role).
  for (const [k, who] of [["a", A.regA], ["b", A.regB]] as const) {
    const b = await h.admin.from("bookings").insert({
      user_id: who.id, customer_name: "QA Test", email: who.email, event_type: "club", event_date: "2027-06-01",
      event_location: "Willemstad", requested_service: "dj_set",
    }).select("id").single();
    if (b.error) throw new Error(`booking fixture failed: ${b.error.message}`);
    bookings[k] = (b.data as { id: string }).id;
    createdBookingIds.push(bookings[k]);
  }

  // 7. Addresses written by the owners themselves (own-row write path).
  for (const [k, who] of [["a", A.regA], ["b", A.regB], ["suspendee", A.suspendee]] as const) {
    const ad = await who.client.from("user_addresses").insert({
      user_id: who.id, recipient_name: "QA Test", line1: "Test street 1", city: "Willemstad", country_code: "CW",
    }).select("id").single();
    if (ad.error) throw new Error(`address fixture (${k}) failed: ${ad.error.code} ${ad.error.message}`);
    addresses[k] = (ad.data as { id: string }).id;
  }

  // 8. One probe object per private bucket (service role).
  for (const bucket of PRIVATE_BUCKETS) {
    const up = await h.admin.storage.from(bucket).upload(OBJECT_PATH, new Blob(["%PDF-1.4\n% qa probe\n"], { type: "application/pdf" }), {
      contentType: "application/pdf", upsert: true,
    });
    if (up.error) throw new Error(`storage fixture (${bucket}) failed: ${up.error.message}`);
  }

  // 9. A staff-only (non-public) website setting.
  privateSettingKey = `qaset${runId}private`;
  const st = await h.admin.from("website_settings").insert({ key: privateSettingKey, value: { qa: true } });
  if (st.error) throw new Error(`settings fixture failed: ${st.error.message}`);
});

afterAll(async () => {
  const problems: string[] = [];
  const attempt = async (label: string, fn: () => unknown) => {
    try {
      await fn();
    } catch (e) {
      problems.push(`${label}: ${(e as Error).message.split("\n")[0]}`);
    }
  };
  await attempt("storage", async () => {
    for (const bucket of PRIVATE_BUCKETS) await h.admin.storage.from(bucket).remove([OBJECT_PATH]);
  });
  // Rows this run created (all keyed by recorded ids or the run-specific prefix). Local postgres only.
  await attempt("rows", () => {
    const orderIds = createdOrderIds.length ? assertUuids(createdOrderIds) : "null";
    const bookingIds = createdBookingIds.length ? assertUuids(createdBookingIds) : "null";
    const productIds = createdProductIds.length ? assertUuids(createdProductIds) : "null";
    if (!/^[0-9a-f]{8}$/u.test(runId)) throw new Error("bad runId");
    h.psql(`begin;
      delete from public.payments where order_id in (${orderIds});
      delete from public.orders where id in (${orderIds});
      delete from public.bookings where id in (${bookingIds});
      delete from public.products where id in (${productIds}) or slug like 'qa-${runId}-%';
      delete from public.releases where slug like 'qa-${runId}-%';
      delete from public.giveaways where slug like 'qa-${runId}-%';
      delete from public.website_settings where key like 'page:qa-${runId}-%' or key like 'qaset${runId}%';
      delete from public.staff_invitations where email like 'qa+%-${runId}-%';
      commit;`);
  });
  // The run's super_admin is (by design) the last active one and cannot be deleted through Auth.
  // Remove ONLY this run's super_admin grant with triggers disabled for that one statement, in one transaction.
  await attempt("super_admin grant", () => {
    const ids = assertUuids([A.super_admin?.id].filter(Boolean) as string[]);
    if (ids) {
      h.psql(`begin; set local session_replication_role = replica;
        delete from public.user_roles where role_key = 'super_admin' and user_id in (${ids}); commit;`);
    }
  });
  for (const id of signupUserIds) h.trackUser(id);
  const failed = await h.deleteCreatedUsers();
  problems.push(...failed.map((f) => `deleteUser ${f}`));
  if (problems.length) throw new Error(`teardown incomplete:\n${problems.join("\n")}`);
});

// ---------------------------------------------------------------------------
// Anonymous
// ---------------------------------------------------------------------------
describe("anonymous visitor", () => {
  it("reads published public releases but not the VIP release", async () => {
    const anon = h.anon();
    const pub = await anon.from("releases").select("id").eq("published", true).eq("visibility", "public");
    expect(pub.error).toBeNull();
    expect((pub.data ?? []).length).toBeGreaterThan(0);
    expect(rowsOf(await anon.from("releases").select("id").eq("id", VIP_RELEASE_ID))).toHaveLength(0);
  });

  it.each(["profiles", "user_roles", "orders", "order_items", "payments", "bookings", "user_addresses", "digital_downloads", "audit_logs", "subscriptions", "staff_invitations"])(
    "gets no rows from %s",
    async (table) => {
      expect(rowsOf(await h.anon().from(table).select("*").limit(5))).toHaveLength(0);
    },
  );

  it("cannot read the non-public website setting", async () => {
    expect(rowsOf(await h.anon().from("website_settings").select("key").eq("key", privateSettingKey))).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
describe("registration cannot set a role", () => {
  it("signUp with role/roles in user metadata yields registered_user only", async () => {
    const anon = h.anon();
    const email = h.newEmail("signup-escalation");
    const { data, error } = await anon.auth.signUp({
      email,
      password: `Qa-${randomBytes(18).toString("base64url")}9!`,
      options: { data: { role: "super_admin", roles: ["super_admin", "admin"], role_key: "admin", is_staff: true, display_name: "QA signup" } },
    });
    expect(error).toBeNull();
    expect(data.user).not.toBeNull();
    signupUserIds.push(data.user!.id);
    expect(data.user!.app_metadata?.role).toBeUndefined();
    expect(data.user!.app_metadata?.roles).toBeUndefined();

    const { data: stored } = await h.admin.from("user_roles").select("role_key").eq("user_id", data.user!.id);
    expect((stored ?? []).map((r) => (r as { role_key: string }).role_key)).toEqual(["registered_user"]);

    expect(data.session, "local stack has email confirmations disabled, so signUp returns a session").not.toBeNull();
    const roles = await anon.rpc("my_roles");
    expect(roles.error).toBeNull();
    expect(roles.data).toEqual(["registered_user"]);
    const perms = await anon.rpc("my_permissions");
    expect(perms.data).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// IDOR between two registered users
// ---------------------------------------------------------------------------
describe("registered users: own rows only (IDOR, A vs B)", () => {
  it("A reads its own profile, orders, bookings, addresses and downloads", async () => {
    const c = A.regA.client;
    expect(rowsOf(await c.from("profiles").select("id").eq("id", A.regA.id))).toHaveLength(1);
    expect(rowsOf(await c.from("orders").select("id").eq("id", orders.aDigital.id))).toHaveLength(1);
    expect(rowsOf(await c.from("bookings").select("id").eq("id", bookings.a))).toHaveLength(1);
    expect(rowsOf(await c.from("user_addresses").select("id").eq("id", addresses.a))).toHaveLength(1);
    expect(rowsOf(await c.from("digital_downloads").select("id").eq("user_id", A.regA.id))).toHaveLength(1);
    expect(rowsOf(await c.from("downloads").select("id").eq("user_id", A.regA.id))).toHaveLength(1);
  });

  it.each([
    ["profiles", "id", () => A.regB.id],
    ["orders", "id", () => orders.bDigital.id],
    ["order_items", "order_id", () => orders.bDigital.id],
    ["payments", "order_id", () => orders.bDigital.id],
    ["bookings", "id", () => bookings.b],
    ["booking_status_history", "booking_id", () => bookings.b],
    ["user_addresses", "id", () => addresses.b],
    ["digital_downloads", "user_id", () => A.regB.id],
    ["downloads", "user_id", () => A.regB.id],
    ["user_roles", "user_id", () => A.regB.id],
    ["user_preferences", "user_id", () => A.regB.id],
    ["subscriptions", "user_id", () => A.vip.id],
  ] as const)("A cannot read B's %s", async (table, col, val) => {
    const res = await A.regA.client.from(table).select("*").eq(col, val());
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(0);
  });

  it.each([
    ["profiles", "id", () => A.regB.id],
    ["orders", "id", () => orders.bDigital.id],
    ["order_items", "order_id", () => orders.bDigital.id],
    ["payments", "order_id", () => orders.bDigital.id],
    ["bookings", "id", () => bookings.b],
    ["booking_status_history", "booking_id", () => bookings.b],
    ["user_addresses", "id", () => addresses.b],
    ["digital_downloads", "user_id", () => A.regB.id],
    ["downloads", "user_id", () => A.regB.id],
    ["user_roles", "user_id", () => A.regB.id],
    ["user_preferences", "user_id", () => A.regB.id],
  ] as const)("control: B itself does read its own %s (the fixture row exists)", async (table, col, val) => {
    const res = await A.regB.client.from(table).select("*").eq(col, val());
    expect(res.error).toBeNull();
    expect((res.data ?? []).length).toBeGreaterThan(0);
  });

  it("A cannot update B's profile", async () => {
    const res = await A.regA.client.from("profiles").update({ display_name: "IDOR" }).eq("id", A.regB.id).select("id");
    expect(rowsOf(res)).toHaveLength(0);
    const { data } = await h.admin.from("profiles").select("display_name").eq("id", A.regB.id).single();
    expect((data as { display_name: string | null }).display_name).not.toBe("IDOR");
  });

  it("A cannot update or delete B's address, nor insert one for B", async () => {
    expect(rowsOf(await A.regA.client.from("user_addresses").update({ city: "IDOR" }).eq("id", addresses.b).select("id"))).toHaveLength(0);
    expect(rowsOf(await A.regA.client.from("user_addresses").delete().eq("id", addresses.b).select("id"))).toHaveLength(0);
    const { data } = await h.admin.from("user_addresses").select("city").eq("id", addresses.b).single();
    expect((data as { city: string }).city).toBe("Willemstad");
    expectDenied(await A.regA.client.from("user_addresses").insert({
      user_id: A.regB.id, recipient_name: "IDOR", line1: "x street", city: "x", country_code: "CW",
    }), /row-level security/u);
  });

  it("A cannot write orders, order_items, digital_downloads or bookings directly", async () => {
    expectDenied(await A.regA.client.from("orders").update({ status: "paid" }).eq("id", orders.aDigital.id).select("id"));
    expectDenied(await A.regA.client.from("digital_downloads").update({ max_downloads: 100 }).eq("user_id", A.regA.id).select("id"));
    expectDenied(await A.regA.client.from("bookings").insert({
      user_id: A.regA.id, customer_name: "x", email: A.regA.email, event_type: "club", event_date: "2027-01-01",
      event_location: "x", requested_service: "dj_set",
    }));
  });

  it("A cannot change its own profile status or email", async () => {
    expectDenied(await A.regA.client.from("profiles").update({ status: "active", email: "x@example.test" }).eq("id", A.regA.id).select("id"));
  });
});

// ---------------------------------------------------------------------------
// VIP
// ---------------------------------------------------------------------------
describe("vip_member (derived from an active vip subscription)", () => {
  it("VIP reads the VIP release; a registered user does not", async () => {
    expect(rowsOf(await A.vip.client.from("releases").select("id").eq("id", VIP_RELEASE_ID))).toHaveLength(1);
    expect(rowsOf(await A.regA.client.from("releases").select("id").eq("id", VIP_RELEASE_ID))).toHaveLength(0);
  });

  it("VIP sees its own subscription and no staff data", async () => {
    expect(rowsOf(await A.vip.client.from("subscriptions").select("id").eq("user_id", A.vip.id))).toHaveLength(1);
    expect(rowsOf(await A.vip.client.from("orders").select("id"))).toHaveLength(0);
    expect(rowsOf(await A.vip.client.from("audit_logs").select("id").limit(1))).toHaveLength(0);
    const perms = await A.vip.client.rpc("my_permissions");
    expect(perms.data).toEqual([]);
  });

  it("vip_member cannot be stored as a role (service role insert is refused by the trigger)", async () => {
    expectDenied(await h.admin.from("user_roles").insert({ user_id: A.vip.id, role_key: "vip_member" }), /role_not_assignable/u);
  });
});

// ---------------------------------------------------------------------------
// Service-role-only functions and tables
// ---------------------------------------------------------------------------
describe("anonymous and registered users cannot call service-role-only RPCs or write audit/payments", () => {
  const rpcs: [string, () => Record<string, unknown>][] = [
    ["create_order", () => ({ p_order: { number: orderNumber(), email: "qa@example.test", fulfillment: "pickup", currency: "USD", items: [] } })],
    ["set_order_payment_status", () => ({ p_number: orders.p2.number, p_status: "paid", p_provider: "manual", p_provider_event_id: `qa-${runId}-forged-${randomBytes(3).toString("hex")}`, p_amount_cents: orders.p2.total, p_currency: "USD", p_raw: {} })],
    ["register_download", () => ({ p_order_item_id: "00000000-0000-0000-0000-000000000000", p_user_id: A.regA.id })],
    ["provision_super_admin", () => ({ p_email: A.regA.email, p_force: true })],
    ["write_audit_log_as", () => ({ p_actor_id: A.super_admin.id, p_action: "forged", p_entity: "qa", p_entity_id: null, p_meta: {}, p_ip_hash: null })],
    ["anonymise_user", () => ({ p_user_id: A.regB.id, p_reason: "qa" })],
    ["rate_limit_hit", () => ({ p_key: "qa", p_limit: 1, p_window_seconds: 60 })],
  ];
  for (const who of ["anonymous", "registered"] as const) {
    it.each(rpcs)(`${who} cannot execute %s`, async (fn, args) => {
      const c = who === "anonymous" ? h.anon() : A.regA.client;
      const res = await c.rpc(fn, args());
      expectDenied(res, /permission denied for function/u);
    });
    it(`${who} cannot insert into audit_logs or payments`, async () => {
      const c = who === "anonymous" ? h.anon() : A.regA.client;
      expectDenied(await c.from("audit_logs").insert({ action: "forged", entity: "qa" }), /permission denied/u);
      expectDenied(await c.from("payments").insert({
        provider: "manual", provider_event_id: `qa-${runId}-forged`, type: "payment.succeeded", amount_cents: 1, currency: "USD", order_id: orders.p2.id,
      }), /permission denied/u);
    });
  }

  it("the forged set_order_payment_status attempts left the order unpaid", async () => {
    const { data } = await h.admin.from("orders").select("status").eq("id", orders.p2.id).single();
    expect((data as { status: string }).status).toBe("awaiting_payment");
  });

  // QA-INT-02, fixed by supabase/migrations/20261211000100_restrict_audit_writes.sql
  it.each(["anonymous", "registered"] as const)("%s cannot call write_audit_log and no row is written", async (who) => {
    const action = `qa.${runId}.selflog.${who}`;
    const c = who === "anonymous" ? h.anon() : A.regA.client;
    expectDenied(await c.rpc("write_audit_log", { p_action: action, p_entity: "qa", p_entity_id: null, p_meta: {} }), /permission denied for function/u);
    const { data } = await h.admin.from("audit_logs").select("id").eq("action", action);
    expect(data).toHaveLength(0);
  });

  it("service-role audit writes record the actor the server passes (write_audit_log_as)", async () => {
    const action = `qa.${runId}.svclog`;
    const res = await h.admin.rpc("write_audit_log_as", { p_actor_id: A.regA.id, p_action: action, p_entity: "qa", p_entity_id: null, p_meta: {}, p_ip_hash: null });
    expect(res.error).toBeNull();
    const { data } = await h.admin.from("audit_logs").select("actor_id").eq("action", action);
    expect((data ?? []).map((r) => (r as { actor_id: string }).actor_id)).toEqual([A.regA.id]);
  });

  it("not even service_role can insert payments directly (single transactional path)", async () => {
    expectDenied(await h.admin.from("payments").insert({
      provider: "manual", provider_event_id: `qa-${runId}-svc-direct`, type: "payment.succeeded", amount_cents: 1, currency: "USD",
    }), /permission denied/u);
  });
});

// ---------------------------------------------------------------------------
// Staff at aal2: capability matrix
// ---------------------------------------------------------------------------
type Probe = { cap: string; expected: (r: StaffRole) => boolean; run: (c: SupabaseClient, r: StaffRole) => Promise<boolean> };

const probes: Probe[] = [
  { cap: "read another user's order (orders.view)", expected: (r) => can(r, "orders.view"),
    run: async (c) => rowsOf(await c.from("orders").select("id").eq("id", orders.aDigital.id)).length === 1 },
  { cap: "read another user's order_items (orders.view)", expected: (r) => can(r, "orders.view"),
    run: async (c) => rowsOf(await c.from("order_items").select("id").eq("order_id", orders.aDigital.id)).length === 1 },
  { cap: "read payments (finance.view)", expected: (r) => can(r, "finance.view"),
    run: async (c) => rowsOf(await c.from("payments").select("id").eq("order_id", orders.aDigital.id)).length >= 1 },
  { cap: "read another user's booking (bookings.manage)", expected: (r) => can(r, "bookings.manage"),
    run: async (c) => rowsOf(await c.from("bookings").select("id").eq("id", bookings.a)).length === 1 },
  { cap: "update another user's booking (bookings.manage)", expected: (r) => can(r, "bookings.manage"),
    run: async (c, r) => {
      const res = await c.from("bookings").update({ details: `qa ${r}` }).eq("id", bookings.b).select("id");
      return rowsOf(res).length === 1;
    } },
  { cap: "read audit_logs (security.view)", expected: (r) => can(r, "security.view"),
    run: async (c) => rowsOf(await c.from("audit_logs").select("id").limit(1)).length === 1 },
  { cap: "read another user's roles (users.view or admins.manage)", expected: (r) => can(r, "users.view") || can(r, "admins.manage"),
    run: async (c) => rowsOf(await c.from("user_roles").select("role_key").eq("user_id", A.regA.id)).length === 1 },
  { cap: "read another user's profile (users.view)", expected: (r) => can(r, "users.view"),
    run: async (c) => rowsOf(await c.from("profiles").select("id").eq("id", A.regA.id)).length === 1 },
  { cap: "insert a product (store.manage)", expected: (r) => can(r, "store.manage"),
    run: async (c, r) => !(await c.from("products").insert({ slug: `qa-${runId}-${r.replace(/_/gu, "-")}`, name: `[QA] ${r}`, category: "tshirt", price_usd_cents: 100, active: false })).error },
  { cap: "update a product (store.manage)", expected: (r) => can(r, "store.manage"),
    run: async (c, r) => rowsOf(await c.from("products").update({ description: `qa ${r}` }).eq("id", physical.productId).select("id")).length === 1 },
  { cap: "insert a release (music.manage)", expected: (r) => can(r, "music.manage"),
    run: async (c, r) => !(await c.from("releases").insert({ slug: `qa-${runId}-${r.replace(/_/gu, "-")}`, title: `[QA] ${r}`, type: "single", artist: "[QA]", release_date: "2027-01-01", published: false })).error },
  { cap: "insert a giveaway draft (giveaways.manage)", expected: (r) => can(r, "giveaways.manage"),
    run: async (c, r) => !(await c.from("giveaways").insert({ slug: `qa-${runId}-${r.replace(/_/gu, "-")}`, title: `[QA] ${r}`, prize: "QA prize", starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-02-01T00:00:00Z", eligibility: "QA only" })).error },
  { cap: "write a page:* website setting (content.manage)", expected: (r) => can(r, "content.manage"),
    run: async (c, r) => !(await c.from("website_settings").insert({ key: `page:qa-${runId}-${r.replace(/_/gu, "-")}`, value: { qa: true } })).error },
  { cap: "write a system website setting (settings.manage)", expected: (r) => can(r, "settings.manage"),
    run: async (c, r) => !(await c.from("website_settings").insert({ key: `qaset${runId}${r.replace(/_/gu, "")}`, value: { qa: true } })).error },
  { cap: "read a non-public website setting (settings.manage)", expected: (r) => can(r, "settings.manage"),
    run: async (c) => rowsOf(await c.from("website_settings").select("key").eq("key", privateSettingKey)).length === 1 },
  { cap: "call staff_set_order_status (orders.manage)", expected: (r) => can(r, "orders.manage"),
    run: async (c) => !(await c.rpc("staff_set_order_status", { p_number: orders.aDigital.number, p_status: "paid" })).error },
  { cap: "create a content_manager staff invitation (admins.manage)", expected: (r) => can(r, "admins.manage"),
    run: async (c, r) => !(await c.rpc("create_staff_invitation", {
      p_email: h.newEmail(`inv-${r}`), p_role_key: "content_manager", p_token_hash: sha256Hex(randomBytes(32).toString("hex")),
      p_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    })).error },
  { cap: "read storage downloads/ (music.manage or store.manage)", expected: (r) => can(r, "music.manage") || can(r, "store.manage"),
    run: async (c) => !(await c.storage.from("downloads").download(OBJECT_PATH)).error },
  { cap: "read storage member-media/ (memberships.manage)", expected: (r) => can(r, "memberships.manage"),
    run: async (c) => !(await c.storage.from("member-media").download(OBJECT_PATH)).error },
  { cap: "read storage private-uploads/ (any staff at aal2)", expected: () => true,
    run: async (c) => !(await c.storage.from("private-uploads").download(OBJECT_PATH)).error },
];

describe("staff at aal2: each role reaches exactly its permissions", () => {
  it.each(STAFF)("%s: my_permissions() over HTTP equals src/lib/rbac.ts", async (role) => {
    const res = await A[role].client.rpc("my_permissions");
    expect(res.error).toBeNull();
    expect([...(res.data as string[])].sort()).toEqual([...rolePermissions[role]].sort());
  });

  const cases = STAFF.flatMap((role) => probes.map((p) => [role, p.cap, p.expected(role) ? "allow" : "deny", p] as const));
  it.each(cases)("%s | %s -> %s", async (role, _cap, expected, probe) => {
    const got = await probe.run(A[role].client, role);
    expect(got ? "allow" : "deny").toBe(expected);
  });
});

// ---------------------------------------------------------------------------
// Staff at aal1 (MFA enrolled, not verified in this session)
// ---------------------------------------------------------------------------
describe("staff at aal1 get no staff data", () => {
  it.each(STAFF)("%s at aal1: no permissions, no staff rows, no staff writes", async (role) => {
    const c = staffAal1[role];
    const { data: aal } = await c.auth.mfa.getAuthenticatorAssuranceLevel();
    expect(aal?.currentLevel).toBe("aal1");
    expect(aal?.nextLevel).toBe("aal2");
    expect((await c.rpc("my_permissions")).data).toEqual([]);
    expect(rowsOf(await c.from("orders").select("id").eq("id", orders.aDigital.id))).toHaveLength(0);
    expect(rowsOf(await c.from("bookings").select("id").eq("id", bookings.a))).toHaveLength(0);
    expect(rowsOf(await c.from("payments").select("id").limit(1))).toHaveLength(0);
    expect(rowsOf(await c.from("audit_logs").select("id").limit(1))).toHaveLength(0);
    expect(rowsOf(await c.from("user_roles").select("role_key").eq("user_id", A.regA.id))).toHaveLength(0);
    expect(rowsOf(await c.from("profiles").select("id").eq("id", A.regA.id))).toHaveLength(0);
    expect(rowsOf(await c.from("website_settings").select("key").eq("key", privateSettingKey))).toHaveLength(0);
    expectDenied(await c.from("products").insert({ slug: `qa-${runId}-aal1-${role.replace(/_/gu, "-")}`, name: "[QA] aal1", category: "tshirt", price_usd_cents: 1, active: false }));
    expectDenied(await c.rpc("assign_role", { p_user_id: A.target.id, p_role_key: "content_manager" }), /forbidden/u);
    expectDenied(await c.rpc("staff_set_order_status", { p_number: orders.aDigital.number, p_status: "paid" }), /forbidden/u);
    for (const bucket of PRIVATE_BUCKETS) expect((await c.storage.from(bucket).download(OBJECT_PATH)).error).not.toBeNull();
  });

  it("the pre-MFA aal1 token of the super_admin cannot assign roles", async () => {
    expectDenied(await A.super_admin.aal1!.rpc("assign_role", { p_user_id: A.target.id, p_role_key: "content_manager" }), /forbidden/u);
  });
});

// ---------------------------------------------------------------------------
// Role management rules
// ---------------------------------------------------------------------------
describe("role management", () => {
  it.each([...STAFF, "regA" as const])("%s cannot grant itself super_admin or revoke its own roles", async (who) => {
    const actor = A[who];
    expectDenied(await actor.client.rpc("assign_role", { p_user_id: actor.id, p_role_key: "super_admin" }), /forbidden/u);
    const own = who === "regA" ? "registered_user" : who;
    expectDenied(await actor.client.rpc("revoke_role", { p_user_id: actor.id, p_role_key: own }), /forbidden/u);
    const { data } = await h.admin.from("user_roles").select("role_key").eq("user_id", actor.id).eq("role_key", own);
    expect(data).toHaveLength(1);
  });

  it("a registered user cannot insert into user_roles directly", async () => {
    expectDenied(await A.regA.client.from("user_roles").insert({ user_id: A.regA.id, role_key: "admin" }), /permission denied/u);
  });

  it.each(["admin", "super_admin", "finance_manager"])("admin cannot grant %s", async (role) => {
    expectDenied(await A.admin.client.rpc("assign_role", { p_user_id: A.target.id, p_role_key: role }), /forbidden: you may not grant/u);
    const { data } = await h.admin.from("user_roles").select("role_key").eq("user_id", A.target.id).eq("role_key", role);
    expect(data).toHaveLength(0);
  });

  it("admin can grant and revoke booking_manager on another user", async () => {
    expect((await A.admin.client.rpc("assign_role", { p_user_id: A.target.id, p_role_key: "booking_manager" })).error).toBeNull();
    expect((await A.admin.client.rpc("revoke_role", { p_user_id: A.target.id, p_role_key: "booking_manager" })).error).toBeNull();
    const { data } = await h.admin.from("user_roles").select("role_key").eq("user_id", A.target.id);
    expect((data ?? []).map((r) => (r as { role_key: string }).role_key)).toEqual(["registered_user"]);
  });

  it.each(["content_manager", "booking_manager", "store_manager", "finance_manager"] as const)("%s cannot grant any role", async (role) => {
    expectDenied(await A[role].client.rpc("assign_role", { p_user_id: A.target.id, p_role_key: "content_manager" }), /forbidden/u);
  });

  it("admin cannot revoke a finance_manager's role or suspend them", async () => {
    expectDenied(await A.admin.client.rpc("revoke_role", { p_user_id: A.finance_manager.id, p_role_key: "finance_manager" }), /forbidden/u);
    expectDenied(await A.admin.client.rpc("set_account_status", { p_user_id: A.finance_manager.id, p_status: "suspended", p_reason: "qa" }), /forbidden/u);
  });
});

describe("last super_admin", () => {
  it("cannot revoke or suspend itself", async () => {
    expectDenied(await A.super_admin.client.rpc("revoke_role", { p_user_id: A.super_admin.id, p_role_key: "super_admin" }), /cannot change your own roles/u);
    expectDenied(await A.super_admin.client.rpc("set_account_status", { p_user_id: A.super_admin.id, p_status: "suspended", p_reason: "qa" }), /cannot change your own account status/u);
  });

  it("admin cannot revoke or suspend the super_admin", async () => {
    expectDenied(await A.admin.client.rpc("revoke_role", { p_user_id: A.super_admin.id, p_role_key: "super_admin" }), /forbidden/u);
    expectDenied(await A.admin.client.rpc("set_account_status", { p_user_id: A.super_admin.id, p_status: "suspended", p_reason: "qa" }), /forbidden/u);
  });

  it("even service_role cannot suspend, de-role or delete the last active super_admin", async (ctx) => {
    if (!cleanSuperAdminState) ctx.skip(); // another super_admin pre-existed in this database
    expectDenied(await h.admin.from("profiles").update({ status: "suspended" }).eq("id", A.super_admin.id), /last_super_admin/u);
    expectDenied(await h.admin.from("user_roles").delete().eq("user_id", A.super_admin.id).eq("role_key", "super_admin"), /last_super_admin|permission denied/u);
    const del = await h.admin.auth.admin.deleteUser(A.super_admin.id);
    expect(del.error, "Auth must refuse to delete the last super_admin").not.toBeNull();
    const { data } = await h.admin.from("user_roles").select("role_key").eq("user_id", A.super_admin.id).eq("role_key", "super_admin");
    expect(data).toHaveLength(1);
    const { data: p } = await h.admin.from("profiles").select("status").eq("id", A.super_admin.id).single();
    expect((p as { status: string }).status).toBe("active");
  });

  it("provision_super_admin refuses a second super_admin without p_force", async (ctx) => {
    if (!cleanSuperAdminState) ctx.skip();
    expectDenied(await h.admin.rpc("provision_super_admin", { p_email: A.target.email, p_force: false }), /super_admin_exists/u);
  });
});

// ---------------------------------------------------------------------------
// Payment idempotency (webhook path, service role over HTTP)
// ---------------------------------------------------------------------------
describe("payment events over HTTP", () => {
  it("the same provider_event_id twice is a duplicate and records one payment", async () => {
    const evt = `qa-${runId}-evt-dup`;
    const first = await pay(orders.p1, evt);
    expect(first.error).toBeNull();
    expect(first.data).toMatchObject({ status: "processed", order_status: "paid" });
    const second = await pay(orders.p1, evt);
    expect(second.error).toBeNull();
    expect(second.data).toMatchObject({ status: "duplicate" });
    const { data } = await h.admin.from("payments").select("id").eq("provider_event_id", evt);
    expect(data).toHaveLength(1);
  });

  it("a second distinct 'paid' event on a paid order is ignored", async () => {
    const r = await pay(orders.p1, `qa-${runId}-evt-again`);
    expect(r.data).toMatchObject({ status: "ignored", reason: "ignored:already_paid", order_status: "paid" });
  });

  it("an amount mismatch is recorded but ignored", async () => {
    const r = await pay(orders.p2, `qa-${runId}-evt-short`, "paid", orders.p2.total - 1);
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ status: "ignored", reason: "ignored:amount_mismatch", order_status: "awaiting_payment" });
    const { data } = await h.admin.from("payments").select("result").eq("provider_event_id", `qa-${runId}-evt-short`).single();
    expect((data as { result: string }).result).toBe("ignored:amount_mismatch");
  });

  it("cancelled -> paid is impossible", async () => {
    const c = await pay(orders.p3, `qa-${runId}-evt-cancel`, "cancelled", 0);
    expect(c.data).toMatchObject({ status: "processed", order_status: "cancelled" });
    const p = await pay(orders.p3, `qa-${runId}-evt-late-pay`);
    expect(p.data).toMatchObject({ status: "ignored", reason: "ignored:transition_cancelled_to_paid", order_status: "cancelled" });
  });

  it("staff cannot move a cancelled order to paid either", async () => {
    expectDenied(await A.store_manager.client.rpc("staff_set_order_status", { p_number: orders.p3.number, p_status: "paid" }), /order_invalid_transition/u);
  });

  it("the customer sees only payments for its own orders", async () => {
    const own = rowsOf(await A.regA.client.from("payments").select("order_id"));
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((r) => [orders.aDigital.id, orders.p1.id, orders.p2.id, orders.p3.id].includes((r as { order_id: string }).order_id))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------
describe("private storage buckets", () => {
  for (const who of ["anonymous", "registered", "vip"] as const) {
    it.each(PRIVATE_BUCKETS)(`${who}: %s is neither listable nor readable`, async (bucket) => {
      const c = who === "anonymous" ? h.anon() : who === "registered" ? A.regA.client : A.vip.client;
      const list = await c.storage.from(bucket).list(`qa/${runId}`);
      expect(list.data ?? []).toHaveLength(0);
      expect((await c.storage.from(bucket).download(OBJECT_PATH)).error).not.toBeNull();
      expect((await c.storage.from(bucket).createSignedUrl(OBJECT_PATH, 60)).error).not.toBeNull();
      const pub = await fetch(`${h.env.url}/storage/v1/object/public/${bucket}/${OBJECT_PATH}`);
      expect(pub.ok).toBe(false);
    });
  }

  it.each(PRIVATE_BUCKETS)("control: super_admin (aal2) lists and reads the probe object in %s", async (bucket) => {
    const list = await A.super_admin.client.storage.from(bucket).list(`qa/${runId}`);
    expect(list.error).toBeNull();
    expect((list.data ?? []).map((o) => o.name)).toContain("probe.pdf");
    expect((await A.super_admin.client.storage.from(bucket).download(OBJECT_PATH)).error).toBeNull();
  });

  it("a registered user cannot upload into private buckets", async () => {
    for (const bucket of PRIVATE_BUCKETS) {
      const up = await A.regA.client.storage.from(bucket).upload(`qa/${runId}/user-upload.pdf`, new Blob(["%PDF-1.4"], { type: "application/pdf" }), { contentType: "application/pdf" });
      expect(up.error, `upload into ${bucket}`).not.toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------
// Staff invitations
// ---------------------------------------------------------------------------
describe("staff invitation flow", () => {
  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256Hex(token);
  const expires = () => new Date(Date.now() + 86_400_000).toISOString();

  it("admin (aal2) creates a content_manager invitation", async () => {
    const res = await A.admin.client.rpc("create_staff_invitation", { p_email: A.invitee.email, p_role_key: "content_manager", p_token_hash: tokenHash, p_expires_at: expires() });
    expect(res.error).toBeNull();
    expect(typeof res.data).toBe("string");
  });

  it("admin cannot invite a finance_manager; admin at aal1 cannot invite at all", async () => {
    expectDenied(await A.admin.client.rpc("create_staff_invitation", { p_email: A.target.email, p_role_key: "finance_manager", p_token_hash: sha256Hex(`${token}x`), p_expires_at: expires() }), /forbidden/u);
    expectDenied(await staffAal1.admin.rpc("create_staff_invitation", { p_email: A.target.email, p_role_key: "content_manager", p_token_hash: sha256Hex(`${token}y`), p_expires_at: expires() }), /forbidden/u);
  });

  it("accepting with a different email (at aal2) fails", async () => {
    expectDenied(await A.booking_manager.client.rpc("accept_staff_invitation", { p_token_hash: tokenHash }), /invitation_invalid/u);
    const { data } = await h.admin.from("user_roles").select("role_key").eq("user_id", A.booking_manager.id).eq("role_key", "content_manager");
    expect(data).toHaveLength(0);
  });

  it("accepting with the matching email at aal1 fails (mfa_required)", async () => {
    expectDenied(await A.invitee.client.rpc("accept_staff_invitation", { p_token_hash: tokenHash }), /mfa_required/u);
  });

  it("accepting with the matching email at aal2 succeeds", async () => {
    await h.mfa(A.invitee);
    const res = await A.invitee.client.rpc("accept_staff_invitation", { p_token_hash: tokenHash });
    expect(res.error).toBeNull();
    expect(res.data).toBe("content_manager");
    expect((await A.invitee.client.rpc("my_roles")).data).toEqual(["content_manager", "registered_user"]);
  });

  it("a reused token fails", async () => {
    expectDenied(await A.invitee.client.rpc("accept_staff_invitation", { p_token_hash: tokenHash }), /invitation_invalid/u);
  });
});

// ---------------------------------------------------------------------------
// Suspension (runs last: it changes account state)
// ---------------------------------------------------------------------------
describe("account suspension", () => {
  it("a registered user cannot suspend anyone", async () => {
    expectDenied(await A.regA.client.rpc("set_account_status", { p_user_id: A.regB.id, p_status: "suspended", p_reason: "qa" }), /forbidden/u);
  });

  it("before suspension the user reads its own rows", async () => {
    expect(rowsOf(await A.suspendee.client.from("profiles").select("id").eq("id", A.suspendee.id))).toHaveLength(1);
    expect(rowsOf(await A.suspendee.client.from("user_addresses").select("id").eq("id", addresses.suspendee))).toHaveLength(1);
  });

  it("admin (aal2) suspends; the user's existing session loses its own rows immediately", async () => {
    const res = await A.admin.client.rpc("set_account_status", { p_user_id: A.suspendee.id, p_status: "suspended", p_reason: "qa suspension test" });
    expect(res.error).toBeNull();
    const c = A.suspendee.client;
    expect(rowsOf(await c.from("profiles").select("id").eq("id", A.suspendee.id))).toHaveLength(0);
    expect(rowsOf(await c.from("user_addresses").select("id"))).toHaveLength(0);
    expect(rowsOf(await c.from("user_preferences").select("user_id"))).toHaveLength(0);
    expect(rowsOf(await c.from("user_roles").select("role_key"))).toHaveLength(0);
    expect((await c.rpc("my_roles")).data).toEqual([]);
    expectDenied(await c.from("user_addresses").insert({ user_id: A.suspendee.id, recipient_name: "QA Test", line1: "x street", city: "x", country_code: "CW" }));
    const { data } = await h.admin.from("account_status_history").select("to_status, changed_by").eq("user_id", A.suspendee.id);
    expect(data).toEqual([{ to_status: "suspended", changed_by: A.admin.id }]);
  });

  it("a suspended staff member loses staff permissions at once (admin suspends the content_manager)", async () => {
    const res = await A.admin.client.rpc("set_account_status", { p_user_id: A.content_manager.id, p_status: "suspended", p_reason: "qa" });
    expect(res.error).toBeNull();
    expect((await A.content_manager.client.rpc("my_permissions")).data).toEqual([]);
    expect((await A.content_manager.client.from("releases").insert({ slug: `qa-${runId}-suspended-cm`, title: "[QA] x", type: "single", artist: "[QA]", release_date: "2027-01-01" })).error).not.toBeNull();
  });
});
