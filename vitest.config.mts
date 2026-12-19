import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The first test to import a route compiles it, which is slow on a cold start.
  test: { include: ["tests/unit/**/*.test.ts"], testTimeout: 30_000 },
});
