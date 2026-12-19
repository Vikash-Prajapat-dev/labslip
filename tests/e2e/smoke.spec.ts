import { expect, test } from "@playwright/test";

test("home page and health check respond", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Right sample. Right patient. Right report." })).toBeVisible();

  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
});

test("the landing page reads in Hindi and can be installed", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("सही सैंपल। सही मरीज़। सही रिपोर्ट।");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
  expect((await request.get("/sw.js")).status()).toBe(200);
  // Outside the demo there is no reset route at all.
  expect((await request.get("/api/demo/reset")).status()).toBe(404);
});
