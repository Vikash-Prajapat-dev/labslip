// Creates an invented patient, order and results, so run it against demo or test data only.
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

/** Orders haemoglobin and fasting sugar for the patient, then collects and receives both tubes. */
async function receivedOrder(page: Page, who: Record<string, unknown>) {
  await logIn(page, "9000000002");
  const { tests } = await (await page.request.get("/api/tests")).json();
  const testIds = ["HB", "FBS"].map((code) => tests.find((t: { code: string }) => t.code === code).id);
  const reply = await page.request.post("/api/orders", { data: { ...who, testIds } });
  expect(reply.status()).toBe(201);
  const order = (await reply.json()) as { id: string; accessionNo: string };

  await logIn(page, "9000000003");
  const digits = order.accessionNo.replace(/\D/g, "");
  for (const tube of ["01", "02"]) {
    for (const step of ["collect", "receive"]) {
      expect((await page.request.post(`/api/samples/${digits}${tube}/${step}`, { data: {} })).status()).toBe(200);
    }
  }
  return order;
}

async function enter(page: Page, accession: string, department: string, name: string, value: string) {
  await page.goto(`/worklist?department=${department}`);
  const input = page.getByRole("region", { name: accession }).getByLabel(`Result: ${name}`);
  await input.fill(value);
  await input.press("Enter");
  await expect(input).toHaveCount(0);
}

test("enter, verify, correct to version 2, and compare with the last visit", async ({ page }) => {
  // A new phone number each run, so the last visit is the one made here.
  const phone = `71${String(Date.now()).slice(-8)}`;
  const patient = { name: "Result Test", phone, ageYears: 40, sex: "M", consent: true };
  const first = await receivedOrder(page, { patient });

  await logIn(page, "9000000004");
  await enter(page, first.accessionNo, "HAEMATOLOGY", "Haemoglobin", "10");
  await enter(page, first.accessionNo, "BIOCHEMISTRY", "Fasting blood sugar", "500");

  await logIn(page, "9000000005");
  await page.goto("/verify");
  const queued = page.getByRole("region", { name: first.accessionNo });
  await expect(queued.getByText("Low", { exact: true })).toBeVisible();
  await expect(queued.getByText("Critical", { exact: true })).toBeVisible();
  await queued.getByRole("button", { name: "Verify: Haemoglobin" }).click();
  await queued.getByRole("button", { name: "Verify: Fasting blood sugar" }).click();
  await expect(queued).toHaveCount(0);

  // A correction keeps version 1, asks why, and needs verifying again.
  await logIn(page, "9000000004");
  await page.goto("/results");
  await page.getByLabel("Scan a barcode or type an accession number").fill(first.accessionNo);
  await page.getByRole("button", { name: "Find" }).click();
  const haemoglobin = page.getByRole("listitem", { name: "Haemoglobin" });
  await expect(haemoglobin.getByRole("button", { name: /Verify/ })).toHaveCount(0);
  // Straight after a page load the button can be on screen a moment before it works.
  await expect(async () => {
    await haemoglobin.getByRole("button", { name: "Correct" }).click({ timeout: 2000 });
    await expect(haemoglobin.getByLabel("Result: Haemoglobin")).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 60_000 });
  await haemoglobin.getByLabel("Result: Haemoglobin").fill("14");
  await haemoglobin.getByLabel("Why is it being corrected?").fill("Typing mistake");
  await haemoglobin.getByRole("button", { name: "Save" }).click();
  await expect(haemoglobin.getByText("Corrected: Typing mistake")).toBeVisible();
  await expect(haemoglobin.getByText("Version 1")).toBeVisible();
  await expect(haemoglobin.getByText("10 g/dL")).toBeVisible();
  await expect(haemoglobin.getByText("Resulted", { exact: false })).toBeVisible();

  // Results exist, so the sample can no longer be rejected.
  await logIn(page, "9000000003");
  const tube = `${first.accessionNo.replace(/\D/g, "")}01`;
  const rejected = await page.request.post(`/api/samples/${tube}/reject`, { data: { reason: "CLOTTED" } });
  expect(rejected.status()).toBe(409);

  await logIn(page, "9000000005");
  await page.goto("/verify");
  await page.getByRole("region", { name: first.accessionNo }).getByRole("button", { name: "Verify: Haemoglobin" }).click();
  await expect(page.getByRole("region", { name: first.accessionNo })).toHaveCount(0);

  // The next visit of the same patient shows the change since this one.
  await logIn(page, "9000000002");
  const { patients } = await (await page.request.get(`/api/patients?phone=${phone}`)).json();
  const second = await receivedOrder(page, { patientId: patients[0].id });
  await logIn(page, "9000000004");
  await enter(page, second.accessionNo, "HAEMATOLOGY", "Haemoglobin", "7.5");
  await logIn(page, "9000000005");
  await page.goto("/verify");
  await expect(page.getByRole("region", { name: second.accessionNo }).getByText(/Large change/)).toBeVisible();
});
