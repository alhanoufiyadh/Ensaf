import { writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test("beneficiary draft resumes and can be discarded", async ({ page }) => {
  await login(page, "amina@example.test");
  await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await page.getByRole("option", { name: /سحاب/ }).click();
  await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByLabel("عنوان الشكوى").fill("رسوم مكررة في فاتورة تجريبية");
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill("وجدت رسومًا في فاتورة الاشتراك وأرغب بمراجعة المبلغ المفوتر.");
  await expect(page.getByText(/التصنيف المقترح ·/)).toBeVisible();
  await expect(page.getByText(/حُفظت المسودة/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("القطاع")).toHaveValue("TELECOM");
  await page.getByRole("button", { name: "التالي", exact: true }).click();
  await expect(page.getByLabel("عنوان الشكوى")).toHaveValue("رسوم مكررة في فاتورة تجريبية");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "حذف المسودة" }).click();
  await expect(page.getByRole("button", { name: "حذف المسودة" })).toHaveCount(0);
});

test("closed original complaint accepts one feedback response", async ({ page }) => {
  await login(page, "mohammed@example.test");
  await page.goto("/beneficiary/complaints/1");
  await page.getByRole("radio", { name: "5", exact: true }).check();
  await page.getByRole("button", { name: "إرسال التقييم" }).click();
  await expect(page.getByText("شكرًا لك، تم تسجيل تقييمك.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "إرسال التقييم" })).toHaveCount(0);
});

test("exports real Excel and PDF files only for an administrator", async ({ page, request }, testInfo) => {
  expect((await request.get("/api/reports/export/xlsx")).status()).toBe(403);
  expect((await request.get("/api/reports/export/pdf")).status()).toBe(403);
  await login(page, "admin@ensaf.test");
  for (const [extension, signature] of [["xlsx", "PK"], ["pdf", "%PDF-"]]) {
    const response = await page.context().request.get(`/api/reports/export/${extension}?period=90`);
    expect(response.status(), extension).toBe(200);
    const artifact = await response.body();
    expect(artifact.subarray(0, signature.length).toString()).toBe(signature);
    await writeFile(testInfo.outputPath(`ensaf-report.${extension}`), artifact);
  }
});
