// The admin's pictures and patient tools. Creates an invented patient and report, and puts a
// logo and signature on the lab (removed again at the end). Demo or test data only.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

try {
  process.loadEnvFile(".env");
} catch {
  // CI sets the variables itself.
}
const password = process.env.SEED_PASSWORD ?? "";
const LOGO = "Logo (PNG or JPEG, under 200 KB)";
const SIGNATURE = "Signature of Demo Pathologist";
const PICTURE = "public/icons/icon-192.png";

test.skip(!password, "SEED_PASSWORD is not set");

async function logIn(page: Page, phone: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("logo and signature reach the report; a patient's data can be downloaded and removed", async ({ page }) => {
  const phone = `73${String(Date.now()).slice(-8)}`;

  await logIn(page, "9000000001");
  await page.goto("/admin/report-settings");
  const header = page.locator("form", { has: page.getByLabel(LOGO) });
  await page.getByLabel(LOGO).setInputFiles(PICTURE);
  await expect(header.locator("img")).toBeVisible();
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/lab") && r.ok());
  await header.getByRole("button", { name: "Save" }).click();
  await saved;
  const signed = page.waitForResponse((r) => r.url().includes("/api/users/") && r.ok());
  await page.getByLabel(SIGNATURE).setInputFiles(PICTURE);
  await signed;

  await logIn(page, "9000000002");
  const { tests } = await (await page.request.get("/api/tests")).json();
  const hb = tests.find((t: { code: string }) => t.code === "HB").id;
  const order = await (
    await page.request.post("/api/orders", {
      data: { patient: { name: "Admin Test", phone, ageYears: 30, sex: "F", consent: true }, testIds: [hb] },
    })
  ).json();
  await logIn(page, "9000000003");
  const tube = `${order.accessionNo.replace(/\D/g, "")}01`;
  for (const step of ["collect", "receive"]) {
    expect((await page.request.post(`/api/samples/${tube}/${step}`, { data: {} })).status()).toBe(200);
  }
  await logIn(page, "9000000004");
  await page.goto(`/results/${order.id}`);
  await page.getByLabel("Result: Haemoglobin").fill("13");
  await page.getByLabel("Result: Haemoglobin").press("Enter");
  await expect(page.getByText("13 g/dL")).toBeVisible();
  await logIn(page, "9000000005");
  await page.goto("/verify");
  const queued = page.getByRole("region", { name: order.accessionNo });
  await queued.getByRole("button", { name: "Verify: Haemoglobin" }).click();
  await expect(queued).toHaveCount(0);

  // Both pictures are on the paper, and really load.
  await page.goto(`/reports/${order.accessionNo}`);
  const pictures = page.locator("article img");
  await expect(pictures).toHaveCount(2);
  for (const picture of await pictures.all()) {
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }

  await logIn(page, "9000000001");
  await page.goto(`/admin/patients?phone=${phone}`);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download their data" }).click();
  const file = readFileSync(await (await download).path(), "utf8");
  expect(file).toContain("Admin Test");
  expect(file).toContain(order.accessionNo);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete personal details" }).click();
  await expect(page.getByText("No patient has this number.")).toBeVisible();

  // Leave the lab as it was found.
  await page.goto("/admin/report-settings");
  await header.getByRole("button", { name: "Remove" }).click();
  const cleared = page.waitForResponse((r) => r.url().endsWith("/api/lab") && r.ok());
  await header.getByRole("button", { name: "Save" }).click();
  await cleared;
  const unsigned = page.waitForResponse((r) => r.url().includes("/api/users/") && r.ok());
  await page.getByRole("button", { name: "Remove" }).last().click();
  await unsigned;
});
