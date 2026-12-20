import { defineConfig, devices } from "@playwright/test";

// Run against the app started with `docker compose up -d`.
export default defineConfig({
  testDir: "./tests/e2e",
  // Generous, for slow PCs: password checking alone is deliberately slow.
  expect: { timeout: 20_000 },
  timeout: 240_000,
  // The tests share one app and database, and each login costs about a second of processor time.
  workers: 2,
  // A test left marked .only must not pass CI by skipping the rest.
  forbidOnly: !!process.env.CI,
  // For the intermittent page mismatch in DECISIONS.md. A pass on retry is reported as "flaky".
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: process.env.APP_URL ?? "http://localhost:3004", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
