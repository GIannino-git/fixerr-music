/**
 * Route handler /admin/export/[resource] with its dependencies mocked:
 * status codes (401/403/404/500/503), permission per resource, column allow-list,
 * CSV formula-injection escaping, headers and the audit entry.
 * Real-HTTP coverage of 404/503 (demo mode) is in tests/e2e/admin-export.spec.ts.
 */
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const checkStaff = vi.fn();
const audit = vi.fn();
const createSupabaseServerClient = vi.fn();

vi.mock("@/lib/auth", () => ({ checkStaff: (...a: unknown[]) => checkStaff(...a) }));
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...a) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => createSupabaseServerClient() }));

const { GET } = await import("@/app/admin/export/[resource]/route");

const call = (resource: string) =>
  GET(new Request(`http://localhost/admin/export/${resource}`) as unknown as NextRequest, { params: Promise.resolve({ resource }) });

const staffUser = { id: "11111111-1111-4111-8111-111111111111", roles: ["admin"], aal: "aal2" };

function fakeClient(result: { data: unknown; error: unknown }) {
  const q = {
    from: vi.fn(() => q),
    select: vi.fn(() => q),
    order: vi.fn(() => q),
    limit: vi.fn(async () => result),
  };
  return q;
}

beforeEach(() => {
  checkStaff.mockReset();
  audit.mockReset();
  audit.mockResolvedValue(true); // audit() returns true only when the row was written
  createSupabaseServerClient.mockReset();
});

describe("GET /admin/export/[resource]: status codes", () => {
  test.each(["unknown", "products", "orders", "audit_logs", "__proto__", "constructor"])("404 for non-exportable resource %j, before any auth work", async (r) => {
    const res = await call(r);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
    expect(checkStaff).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test.each([
    ["unauthenticated", 401],
    ["forbidden", 403],
    ["mfa_required", 403],
    ["not_configured", 503],
  ] as const)("checkStaff reason %s -> %i, no query, no audit", async (reason, status) => {
    checkStaff.mockResolvedValue({ ok: false, reason });
    const res = await call("customers");
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: reason });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test.each([
    ["customers", "users.view"],
    ["newsletter_subscribers", "newsletter.manage"],
    ["contact_messages", "messages.manage"],
  ])("%s requires %s", async (resource, perm) => {
    checkStaff.mockResolvedValue({ ok: false, reason: "forbidden" });
    await call(resource);
    expect(checkStaff).toHaveBeenCalledWith(perm);
  });

  test("503 when the server client is unavailable after a passing staff check", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    createSupabaseServerClient.mockResolvedValue(null);
    const res = await call("customers");
    expect(res.status).toBe(503);
    expect(audit).not.toHaveBeenCalled();
  });

  test("500 with a generic body on a query error, and no audit entry", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    createSupabaseServerClient.mockResolvedValue(fakeClient({ data: null, error: { code: "42501", message: "secret detail" } }));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call("customers");
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(body).toBe(JSON.stringify({ error: "export_failed" }));
    expect(body).not.toContain("secret detail");
    expect(audit).not.toHaveBeenCalled();
    err.mockRestore();
  });
});

describe("GET /admin/export/[resource]: CSV output", () => {
  test("fails closed: 503 audit_unavailable and no CSV when the audit row could not be written", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    createSupabaseServerClient.mockResolvedValue(fakeClient({ data: [{ email: "a@example.test", display_name: "A", status: "active", created_at: "2026-12-01" }], error: null }));
    audit.mockResolvedValue(false);
    const res = await call("customers");
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).not.toContain("text/csv");
    expect(res.headers.get("content-disposition")).toBeNull();
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({ error: "audit_unavailable" });
    expect(body).not.toContain("a@example.test");
    expect(audit).toHaveBeenCalledTimes(1);
  });

  test("customers: queries profiles with the allow-listed columns only, escapes formulas, audits the export", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    const rows = [
      { email: "a@example.test", display_name: "=HYPERLINK(\"http://evil.example\",\"x\")", status: "active", created_at: "2026-12-01" },
      { email: "+1@example.test", display_name: "-2+3", status: "@SUM(A1)", created_at: "\t=1" },
      { email: "b@example.test", display_name: "Say \"hi\", ok", status: null, created_at: "\r=cmd" },
    ];
    const client = fakeClient({ data: rows, error: null });
    createSupabaseServerClient.mockResolvedValue(client);

    const res = await call("customers");
    expect(res.status).toBe(200);
    expect(client.from).toHaveBeenCalledWith("profiles");
    expect(client.select).toHaveBeenCalledWith("email,display_name,status,created_at");
    expect(client.limit).toHaveBeenCalledWith(10_000);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="customers-\d{4}-\d{2}-\d{2}\.csv"$/u);

    const lines = (await res.text()).split("\r\n");
    expect(lines[0]).toBe("email,display_name,status,created_at");
    expect(lines[1]).toBe('"a@example.test","\'=HYPERLINK(""http://evil.example"",""x"")","active","2026-12-01"');
    expect(lines[2]).toBe('"\'+1@example.test","\'-2+3","\'@SUM(A1)","\'\t=1"');
    // every cell is quoted, quotes doubled, null -> empty, a leading CR is neutralised
    expect(lines[3]).toBe('"b@example.test","Say ""hi"", ok","","\'\r=cmd"');
    expect(lines).toHaveLength(4);
    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledWith({ actorId: staffUser.id, action: "data.exported", entity: "profiles", entityId: "customers", details: { rows: 3 } });
  });

  test("empty export still returns the header row and is audited with rows: 0", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    createSupabaseServerClient.mockResolvedValue(fakeClient({ data: [], error: null }));
    const res = await call("newsletter_subscribers");
    expect(await res.text()).toBe("email,status,locale,created_at");
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ entity: "newsletter_subscribers", details: { rows: 0 } }));
  });

  test("contact_messages export never includes the message body", async () => {
    checkStaff.mockResolvedValue({ ok: true, user: staffUser });
    const client = fakeClient({ data: [], error: null });
    createSupabaseServerClient.mockResolvedValue(client);
    await call("contact_messages");
    const cols = (client.select.mock.calls[0] as unknown as [string])[0].split(",");
    expect(cols).toEqual(["name", "email", "subject", "status", "created_at"]);
    expect(cols).not.toContain("message");
  });
});
