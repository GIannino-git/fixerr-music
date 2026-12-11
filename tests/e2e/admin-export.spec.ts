import { expect, test } from "@playwright/test";

/**
 * /admin/export/[resource] over real HTTP against the dev server (demo mode: Supabase not configured).
 * 401/403/500 and the CSV body are covered by tests/unit/admin-export-route.test.ts (mocked dependencies),
 * because they need a Supabase-backed server with an authenticated staff session.
 */
test.describe("/admin/export/[resource] (HTTP, demo mode)", () => {
  for (const resource of ["unknown", "products", "orders", "audit_logs"]) {
    test(`${resource}: 404 JSON, no CSV`, async ({ request }) => {
      const res = await request.get(`/admin/export/${resource}`, { maxRedirects: 0 });
      expect(res.status()).toBe(404);
      expect(res.headers()["content-type"]).toContain("application/json");
      expect(await res.json()).toEqual({ error: "not_found" });
    });
  }

  for (const resource of ["customers", "newsletter_subscribers", "contact_messages"]) {
    test(`${resource}: anonymous visitor gets no data (503 not_configured in demo mode)`, async ({ request }) => {
      const res = await request.get(`/admin/export/${resource}`, { maxRedirects: 0 });
      expect(res.status()).toBe(503);
      expect(res.headers()["content-type"]).not.toContain("text/csv");
      expect(res.headers()["content-disposition"]).toBeUndefined();
      expect(await res.json()).toEqual({ error: "not_configured" });
    });
  }
});
