import { expect, test, type Page } from "@playwright/test";

/** Public routes available in demo mode (seed slugs from src/lib/content/seed.ts). */
const publicRoutes = [
  "/", "/about", "/music", "/music/placeholder-ep", "/videos", "/events", "/events/upcoming-show-placeholder",
  "/booking", "/studio", "/beats", "/shop", "/shop/logo-tee-sample", "/cart", "/checkout", "/membership",
  "/exclusive", "/giveaways", "/collaborations", "/press-kit", "/privacy", "/terms", "/contact",
  "/login", "/register", "/forgot-password",
];

for (const route of publicRoutes) {
  test(`public route ${route} returns 200 with an h1`, async ({ page }) => {
    const res = await page.goto(route);
    expect(res, `no response for ${route}`).not.toBeNull();
    expect(res!.status(), `status for ${route}`).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });
}

test("unknown route renders the 404 page", async ({ page }) => {
  const res = await page.goto("/this-route-does-not-exist-e2e");
  expect(res!.status()).toBe(404);
  await expect(page.locator("h1")).toContainText(/not\s*found/i);
});

/** Click a visible in-page link (client-side navigation keeps React state alive). */
async function clickVisibleLink(page: Page, href: string) {
  const isMobile = (page.viewportSize()?.width ?? 1280) < 1280;
  let link = page.locator(`a[href="${href}"]:visible`).first();
  if (isMobile && (await link.count()) === 0) {
    await page.getByRole("button", { name: /menu/i }).click();
    link = page.locator(`#mobile-menu a[href="${href}"]`).first();
  }
  await link.scrollIntoViewIfNeeded();
  await link.click();
}

test("global player persists across client-side navigation", async ({ page }) => {
  await page.goto("/music/placeholder-ep");
  await page.getByRole("button", { name: "Play EP Track A" }).first().click();
  await expect(page.getByTestId("player-bar")).toBeVisible();
  await expect(page.getByTestId("player-title")).toHaveText("EP Track A");
  await clickVisibleLink(page, "/about");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByTestId("player-bar")).toBeVisible();
  await expect(page.getByTestId("player-title")).toHaveText("EP Track A");
});

test("language selector switches to a draft locale and shows the draft notice", async ({ page }) => {
  // Wait for hydration: a selectOption before React attaches onChange is silently lost.
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByTestId("draft-locale")).toHaveCount(0);
  let select = page.getByTestId("language-select").locator("visible=true").first();
  if ((await select.count()) === 0) {
    await page.getByRole("button", { name: /menu/i }).click();
    select = page.locator("#mobile-menu").getByTestId("language-select");
  }
  await select.selectOption("pap");
  await expect(page.getByTestId("draft-locale")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "pap");
  expect((await page.context().cookies()).find((c) => c.name === "fx_locale")?.value).toBe("pap");
});

test("add to cart updates the count and cart subtotal", async ({ page }) => {
  await page.goto("/shop/logo-tee-sample");
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: /add to cart/i }).click();
  await expect(page.getByTestId("cart-count")).toHaveText("2");
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line")).toHaveCount(1);
  await expect(page.getByTestId("cart-subtotal")).toHaveText("$60.00");
  await expect(page.getByTestId("cart-count")).toHaveText("2");
});

test("/admin is not reachable by an anonymous visitor", async ({ page }) => {
  // With Supabase configured the layout redirects to /login?next=/admin.
  // In demo mode (no Supabase) checkStaff() returns not_configured and the layout
  // renders a "Setup required" gate instead (src/app/admin/layout.tsx), so no redirect happens.
  await page.goto("/");
  const demo = (await page.getByTestId("demo-banner").count()) > 0;
  await page.goto("/admin");
  if (demo) {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Setup required");
    await expect(page.getByRole("link", { name: "Overview" })).toHaveCount(0);
  } else {
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin|\/login\?next=\/admin/);
  }
});

test("/admin redirects an anonymous visitor to /login (requires Supabase, skipped in demo mode)", async ({ page }) => {
  await page.goto("/");
  test.skip((await page.getByTestId("demo-banner").count()) > 0, "demo mode: admin shows the Setup required gate, not a redirect");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login(\?|$)/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/admin");
});
