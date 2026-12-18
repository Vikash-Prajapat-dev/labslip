import { defineConfig, devices } from "@playwright/test";

// Run against the app started with `docker compose up -d`.
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: process.env.APP_URL ?? "http://localhost:3004", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
