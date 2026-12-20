// Creates an invented patient, order and report, so run it against demo or test data only.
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

test("print only when verified, check by code, correct, and see the corrected report", async ({ page }) => {
  const phone = `72${String(Date.now()).slice(-8)}`;
  await logIn(page, "9000000002");
  const { tests } = await (await page.request.get("/api/tests")).json();
  const hb = tests.find((t: { code: string }) => t.code === "HB").id;
  const order = await (
    await page.request.post("/api/orders", {
      data: { patient: { name: "Report Test", phone, ageYears: 40, sex: "M", consent: true }, testIds: [hb] },
    })
  ).json();
  const report = `/api/reports/${order.accessionNo}`;

  await logIn(page, "9000000003");
  const tube = `${order.accessionNo.replace(/\D/g, "")}01`;
  for (const step of ["collect", "receive"]) {
    await page.request.post(`/api/samples/${tube}/${step}`, { data: {} });
  }
  await logIn(page, "9000000004");
  await page.goto(`/results/${order.id}`);
  await page.getByLabel("Result: Haemoglobin").fill("10");
  await page.getByLabel("Result: Haemoglobin").press("Enter");
  await expect(page.getByText("10 g/dL")).toBeVisible();
  // Printing the screen with the browser's own menu gives a blank page, not an unverified result.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("10 g/dL")).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  // Not verified yet: nothing to print.
  await logIn(page, "9000000002");
  await page.goto(`/reports/${order.accessionNo}`);
  await expect(page.getByText("only when every test in the order is verified")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print report" })).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(0);
  expect((await (await page.request.get(report)).json()).report).toBeNull();

  const verify = async () => {
    await logIn(page, "9000000005");
    await page.goto("/verify");
    const queued = page.getByRole("region", { name: order.accessionNo });
    await queued.getByRole("button", { name: "Verify: Haemoglobin" }).click();
    await expect(queued).toHaveCount(0);
  };
  await verify();

  await logIn(page, "9000000002");
  await page.goto(`/reports/${order.accessionNo}`);
  const paper = page.locator("article");
  await expect(paper.getByText("Report Test")).toBeVisible();
  await expect(paper.getByText("Low", { exact: true })).toBeVisible();
  await expect(paper.getByText("Demo Pathologist")).toBeVisible();
  await expect(paper.getByText("CORRECTED REPORT")).toHaveCount(0);
  const { report: first } = await (await page.request.get(report)).json();
  const check = async (code: string) => (await (await page.request.get(`/api/verify/${code}`)).json()).status;
  expect(await check(first.code)).toBe("current");

  await page.context().clearCookies();
  await page.goto(`/check/${first.code}`);
  await expect(page.getByText("is valid and current")).toBeVisible();
  await expect(page.getByText("Report Test")).toHaveCount(0);

  // A correction makes the printed copy out of date at once.
  await logIn(page, "9000000004");
  await page.goto(`/results/${order.id}`);
  await page.getByRole("button", { name: "Correct" }).click();
  await page.getByLabel("Result: Haemoglobin").fill("14");
  await page.getByLabel("Why is it being corrected?").fill("Typing mistake");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Corrected: Typing mistake")).toBeVisible();
  expect(await check(first.code)).toBe("replaced");
  await verify();

  await logIn(page, "9000000002");
  await page.goto(`/reports/${order.accessionNo}`);
  await expect(paper.getByText("CORRECTED REPORT")).toBeVisible();
  await expect(paper.getByText("Previously reported as 10. Reason: Typing mistake")).toBeVisible();
  await page.getByRole("button", { name: "Mark delivered" }).click();
  await expect(page.getByRole("button", { name: "Mark delivered" })).toHaveCount(0);
  await page.getByRole("link", { name: /^Version 1/ }).click();
  await expect(page.getByText("Do not hand it out")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print report" })).toHaveCount(0);

  // Who saw and did what is on record; the export holds no names.
  await logIn(page, "9000000001");
  await page.goto("/admin/audit?action=report");
  await expect(page.getByRole("cell", { name: "report.view" }).first()).toBeVisible();
  const csv = await (await page.request.get("/api/export/results.csv")).text();
  expect(csv).toContain(order.accessionNo);
  expect(csv).not.toContain("Report Test");
});
