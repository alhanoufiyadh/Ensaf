import { expect, test } from "@playwright/test";

test("sector detail restores keyboard focus and prefills the complaint sector after sign-in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText("المنصة بالأرقام", { exact: true })).toHaveCount(0);
  const sector = page.getByRole("button", { name: "الاتصالات", exact: true });
  await sector.focus();
  await page.keyboard.press("Enter");
  // A sector expands an inline card; Escape closes it and returns focus to the sector.
  const dialog = page.locator("#sector-detail-TELECOM");
  await expect(dialog.getByText(/انقطاع الإنترنت/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sector).toHaveAttribute("aria-expanded", "false");
  await expect(sector).toBeFocused();
  await sector.click();
  await dialog.getByRole("link", { name: "تقديم شكوى" }).click();

  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("البريد الإلكتروني").fill("mohammed@example.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page).toHaveURL(/\/beneficiary\/complaints\/new\?sector=TELECOM$/);
  await expect(page.getByLabel("القطاع")).toHaveValue("TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await expect(page.getByRole("option", { name: /سحاب/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /نور للطاقة/ })).toHaveCount(0);
});

test("the beneficiary sees four stages and can expand their authorized history", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill("mohammed@example.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL(/\/beneficiary$/);
  await page.goto("/beneficiary/complaints/1");
  const progress = page.getByRole("region", { name: "متابعة الشكوى" });
  await expect(progress.getByRole("listitem")).toHaveCount(4);
  await expect(progress.getByText("إغلاق الشكوى", { exact: true })).toBeVisible();
  await page.getByText("تفاصيل رحلة الشكوى", { exact: true }).click();
  await expect(page.locator("details[open]")).toContainText("مغلقة");
});
