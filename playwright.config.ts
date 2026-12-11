import { defineConfig, devices } from "@playwright/test";

/**
 * E2E config. The app server is started separately (no webServer block).
 * E2E_BASE_URL         target origin (default http://localhost:3100)
 * E2E_CHROMIUM_PATH    optional Chromium executable, for machines whose preinstalled
 *                      browser revision differs from the one @playwright/test expects.
 */
const executablePath = process.env.E2E_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
    launchOptions: { executablePath, args: ["--autoplay-policy=no-user-gesture-required"] },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
