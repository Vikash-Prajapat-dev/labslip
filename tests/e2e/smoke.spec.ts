import { expect, test } from "@playwright/test";

test("home page and health check respond", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LabSlip" })).toBeVisible();

  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
});
