import { expect, test } from "@playwright/test";

test("hosted mode suppresses public demo authentication and supports visitor sessions", async ({ page }, testInfo) => {
  // Two sign-in methods are offered; the one-time code is simulated and is not shown to the public.
  await page.goto("/login");
  await expect(page.locator('a[href^="/login/otp"]').first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("hosted-login.png"), fullPage: true });
  await page.locator('input[name="email"]').fill("admin@ensaf.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByText("البريد الإلكتروني أو كلمة المرور غير صحيحة.", { exact: true })).toBeVisible();
  await page.goto("/register");
  await page.locator('input[name="fullName"]').fill("اختبار الاستضافة المعزول");
  await page.locator('select[name="identityType"]').selectOption("PASSPORT");
  await page.locator('input[name="identityNumber"]').fill("HOSTED2026");
  await page.locator('input[name="mobile"]').fill("0594415833");
  await page.locator('input[name="email"]').fill("hosted-visitor@example.test");
  await page.locator('input[name="password"]').fill("Synthetic@2026");
  await page.locator('input[name="confirmPassword"]').fill("Synthetic@2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "إنشاء الحساب", exact: true }).click();
  await expect(page).toHaveURL(/\/beneficiary$/);
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.locator('button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: "تسجيل الخروج" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/beneficiary");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.locator('input[name="email"]').fill("hosted-visitor@example.test");
  await page.locator('input[name="password"]').fill("Synthetic@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page).toHaveURL(/\/beneficiary$/);
});
