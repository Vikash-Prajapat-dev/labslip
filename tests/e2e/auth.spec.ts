// Needs the seeded demo users. Changes nothing in the database.
import { expect, test, type Page } from "@playwright/test";

try {
  process.loadEnvFile(".env");
} catch {
  // CI sets the variables itself.
}
const password = process.env.SEED_PASSWORD ?? "";

async function logIn(page: Page, phone: string) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.skip(!password, "SEED_PASSWORD is not set");

test("visitors are sent to the login page and get 401 from the API", async ({ page, request }) => {
  await page.goto("/catalogue");
  await expect(page).toHaveURL(/\/login/);
  expect((await request.get("/api/tests")).status()).toBe(401);
});

test("the front desk can read the catalogue but not change it", async ({ page }) => {
  await logIn(page, "9000000002");
  await page.goto("/catalogue");
  await expect(page.getByRole("link", { name: "Haemoglobin", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add test" })).toHaveCount(0);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/dashboard/);
  expect((await page.request.get("/api/tests")).status()).toBe(200);
  expect((await page.request.post("/api/tests", { data: {} })).status()).toBe(403);
  expect((await page.request.get("/api/users")).status()).toBe(403);
});

test("an admin can check a CSV file, switch to Hindi and log out", async ({ page }) => {
  await logIn(page, "9000000001");
  await page.goto("/catalogue/import");
  await page.getByLabel("Choose a CSV file").setInputFiles("public/catalogue-template.csv");
  await expect(page.getByRole("status")).toContainText("The file is fine");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { name: "CSV से जाँच आयात करें" })).toBeVisible();
  await page.getByRole("button", { name: "लॉग आउट" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("a wrong password is refused", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill("9000000003");
  await page.getByLabel("Password").fill("definitely-wrong");
  await page.getByRole("button", { name: "Log in" }).click();
  // Not getByRole("alert"): Next.js has its own hidden alert for page announcements.
  await expect(page.getByText("Wrong phone number or password.")).toBeVisible();
});
