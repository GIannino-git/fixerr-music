/**
 * Integration tests against the LOCAL Supabase stack (HTTP: PostgREST, Auth, Storage).
 * Run: npm run test:integration
 * Keys are loaded from .env.test.local (git-ignored) into process.env; values are never printed.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

const envFile = r("./.env.test.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  resolve: {
    alias: [
      { find: /^server-only$/, replacement: r("./tests/unit/stubs/server-only.ts") },
      { find: /^@\//, replacement: r("./src") + "/" },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    // One shared set of throwaway users and one Auth rate-limit budget: run files and tests serially.
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 30_000,
    hookTimeout: 240_000,
    restoreMocks: true,
  },
});
