// Creates an invented patient and order, so run it against demo or test data only.
import { expect, test, type Page } from "@playwright/test";

try {
  process.loadEnvFile(".env");
} catch {
  // CI sets the variables itself.
}
const password = process.env.SEED_PASSWORD ?? "";

async function logIn(page: Page, phone: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.skip(!password, "SEED_PASSWORD is not set");

test("order, label, collect, reject, collect again and receive", async ({ page }) => {
  const phone = `7${String(Date.now()).slice(-9)}`;

  await logIn(page, "9000000002");
  await page.goto("/orders/new");
  await page.getByLabel("Patient's phone number").fill(phone);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByLabel("Patient name").fill("Browser Test");
  await page.getByLabel("Age (years)").fill("34");
  await page.getByLabel(/^Sex/).selectOption("F");
  await page.getByRole("checkbox", { name: /has been told/ }).check();
  // CBC needs an EDTA tube and the lipid profile a serum tube.
  await page.getByLabel("Complete blood count (CBC)").check();
  await page.getByLabel("Lipid profile").check();
  await page.getByRole("button", { name: "Place order" }).click();

  const heading = page.getByRole("heading", { name: /^LS-\d{6}-\d{4}$/ });
  await expect(heading).toBeVisible();
  const accession = await heading.innerText();
  await page.getByRole("link", { name: "Sample labels" }).click();
  await expect(page.locator("main svg")).toHaveCount(2);

  await logIn(page, "9000000003");
  await page.goto("/collection");
  const scan = page.getByLabel("Scan a barcode or type an accession number");
  const first = `${accession.replace(/\D/g, "")}01`;
  await scan.fill(first);
  await scan.press("Enter");

  const scanned = page.getByRole("region", { name: "Scanned" });
  await scanned.getByRole("button", { name: "Mark collected" }).click();
  await expect(scanned.getByText("Collected", { exact: false }).first()).toBeVisible();
  await scanned.getByLabel("Rejection reason").selectOption("CLOTTED");
  await scanned.getByRole("button", { name: "Reject" }).click();
  await scanned.getByRole("button", { name: "Collect again" }).click();
  await expect(scanned.getByText("Collected again on a new tube")).toBeVisible();

  // The replacement is tube 3. The old barcode can no longer be moved.
  const replacement = `${accession.replace(/\D/g, "")}03`;
  expect((await page.request.post(`/api/samples/${first}/collect`, { data: {} })).status()).toBe(409);
  await scan.fill(replacement);
  await scan.press("Enter");
  await scanned.getByRole("button", { name: "Mark collected" }).click();
  await scanned.getByRole("button", { name: "Mark received in lab" }).click();
  await expect(scanned.getByRole("button", { name: "Mark received in lab" })).toHaveCount(0);
  await expect(scanned.getByText("Received", { exact: false }).first()).toBeVisible();
});

test("orders placed at the same moment get different accession numbers", async ({ page }) => {
  await logIn(page, "9000000002");
  const { tests } = await (await page.request.get("/api/tests")).json();
  const replies = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      page.request.post("/api/orders", {
        data: {
          patient: { name: `Queue Test ${i}`, phone: "7000000000", ageYears: 30, sex: "M", consent: true },
          testIds: [tests[0].id],
        },
      }),
    ),
  );
  expect(replies.map((r) => r.status())).toEqual(Array(20).fill(201));
  const numbers = await Promise.all(replies.map(async (r) => (await r.json()).accessionNo as string));
  expect(new Set(numbers).size).toBe(20);
});
