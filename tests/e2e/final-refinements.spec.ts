import { expect, test } from "@playwright/test";
import { SECTORS } from "../../src/lib/constants";

const labels: Record<string, string> = { TELECOM: "الاتصالات", ENERGY: "الطاقة", WATER: "المياه", TRANSPORT: "النقل", ECOMMERCE: "التجارة الإلكترونية", BANKING: "الخدمات المصرفية" };

test("every sector survives one-click demo sign-in and preselects its sector", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const sector of SECTORS) {
    await page.goto("/");
    await page.getByRole("button", { name: new RegExp(`^${labels[sector]}`) }).first().click();
    await page.locator(".sector-orbit-item[data-open=true]").getByRole("link", { name: "تقديم شكوى" }).click();
    await expect(page).toHaveURL(new RegExp(`/login\\?next=.*${sector}`));
    await page.getByRole("button", { name: /مستفيد \(مواطن\)/ }).click();
    await expect(page).toHaveURL(new RegExp(`/beneficiary/complaints/new\\?sector=${sector}$`));
    await expect(page.getByLabel("القطاع")).toHaveValue(sector);
    await page.context().clearCookies();
  }
});

test("an arbitrary next value is ignored after demo sign-in (no open redirect)", async ({ page }) => {
  await page.goto("/login?next=" + encodeURIComponent("https://evil.example/"));
  await page.getByRole("button", { name: /مستفيد \(مواطن\)/ }).click();
  await expect(page).toHaveURL(/\/beneficiary$/);
});

test("shared demo accounts are read-only; a demo manager cannot create a privileged account", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/profile");
  await expect(page.locator('input[name="mobile"]')).toBeDisabled();
  await expect(page.locator('input[name="password"]')).toBeDisabled();
  // The form is posted to the server action, which must refuse it.
  await page.goto("/admin/users/new");
  await page.getByLabel("الاسم الكامل").fill("مشرف جديد");
  await page.getByLabel("الدور").selectOption("ADMIN");
  await page.getByLabel("البريد الإلكتروني").fill("new.admin@example.test");
  await page.getByLabel("رقم الجوال").fill("0559988776");
  await page.locator('input[name="password"]').fill("Ensaf@2026x");
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByText("يمكن إنشاء حسابات مستفيدين فقط")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/users\/new/);
});

test("complaint tab counts follow the active filters", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/admin/complaints?tab=all&period=30");
  const all = page.getByRole("link", { name: /^الكل/ }).first();
  const countText = (await all.innerText()).replace(/\D/g, "");
  const total = (await page.getByText(/من \d+|of \d+/).first().innerText()).match(/\d+/g)!.pop();
  expect(countText).toBe(total);
});
