// Opens every screen in Hindi as the role that uses it, and fails on any broken page,
// script error or missing translation. Needs the seeded users; changes nothing.
import { expect, test, type Page } from "@playwright/test";

try {
  process.loadEnvFile(".env");
} catch {
  // CI sets the variables itself.
}
const password = process.env.SEED_PASSWORD ?? "";

test.skip(!password, "SEED_PASSWORD is not set");

const SCREENS: [role: string, phone: string, paths: string[]][] = [
  [
    "admin",
    "9000000001",
    [
      "/dashboard",
      "/orders",
      "/orders/new",
      "/catalogue",
      "/catalogue/import",
      "/catalogue/tests/new",
      "/catalogue/panels",
      "/stats",
      "/admin/users",
      "/admin/patients",
      "/admin/report-settings",
      "/admin/audit",
    ],
  ],
  ["front desk", "9000000002", ["/dashboard", "/orders", "/orders/new"]],
  ["phlebotomist", "9000000003", ["/dashboard", "/collection"]],
  ["technician", "9000000004", ["/dashboard", "/worklist", "/results"]],
  ["pathologist", "9000000005", ["/dashboard", "/verify", "/results", "/stats"]],
];

/** Collects what a person would not see but should worry about. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`${page.url()}: ${message.text()}`);
  });
  return problems;
}

async function logInHindi(page: Page, phone: string, baseURL: string) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.context().addCookies([{ name: "locale", value: "hi", url: baseURL }]);
}

for (const [role, phone, paths] of SCREENS) {
  test(`every ${role} screen works in Hindi`, async ({ page, baseURL }) => {
    const problems = watch(page);
    await logInHindi(page, phone, baseURL!);

    for (const path of paths) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page, path).toHaveURL(new RegExp(`${path}$`));
      await expect(page.locator("html"), path).toHaveAttribute("lang", "hi");
      await expect(page.locator("main h1"), path).toBeVisible();
    }
    expect(problems).toEqual([]);
  });
}

test("an order's page, labels and receipt work in Hindi", async ({ page, baseURL }) => {
  const problems = watch(page);
  await logInHindi(page, "9000000002", baseURL!);

  await page.goto("/orders");
  const first = page.locator('main a[href^="/orders/c"]').first();
  test.skip((await first.count()) === 0, "There are no orders yet");
  const order = (await first.getAttribute("href"))!;
  for (const path of [order, `${order}/labels`, `${order}/receipt`]) {
    expect((await page.goto(path))?.status(), path).toBe(200);
    await expect(page.locator("main h1").first(), path).toBeVisible();
  }
  expect(problems).toEqual([]);
});
