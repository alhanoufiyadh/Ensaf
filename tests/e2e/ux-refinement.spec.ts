import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test("homepage: no public tracking, track action goes to login, no evaluator links", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#track")).toHaveCount(0);
  await expect(page.getByLabel("رقم الجوال المسجل")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "متابعة شكوى" }).first()).toHaveAttribute("href", "/login");
  await expect(page.locator('a[href="/guide"]')).toHaveCount(0); // no evaluator links on the public page
  // The journey keeps its stage tabs but no date calculator.
  await expect(page.getByRole("tab")).toHaveCount(5);
  await expect(page.locator('#how input[type="date"]')).toHaveCount(0);
});

test("login: the registration link sits directly under the sign-in button", async ({ page }) => {
  await page.goto("/login");
  const submit = await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).last().boundingBox();
  const reg = await page.getByRole("link", { name: "سجّل الآن" }).boundingBox();
  expect(reg!.y - (submit!.y + submit!.height)).toBeLessThan(80);
});

test("assistant recognises Arabic-Indic amounts", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("#assistant");
  await demo.locator("#assistant-text").fill("خصموا مني مرتين قيمة الباقة ٣٩ ريال من رصيدي وكلمت خدمة العملاء ما ردوا علي من يوم الأحد");
  await expect(demo.getByText("الفوترة والرسوم").first()).toBeVisible();
  await expect(demo.getByText(/المبلغ/)).toHaveCount(0);
});

test("beneficiary cards separate what the beneficiary must do from what staff do", async ({ page }) => {
  await login(page, "mohammed@example.test");
  await page.goto("/beneficiary");
  await expect(page.getByText(/لا يلزمك فعل شيء/).first()).toBeVisible();
  await expect(page.getByText("آخر تحديث").first()).toBeVisible();
  await expect(page.getByText("التاريخ التقديري للإنجاز").first()).toBeVisible();
});

test("manager dashboard leads with urgent work; reports export is one menu with no table scroll", async ({ page }) => {
  await login(page, "admin@ensaf.test");
  await page.goto("/admin");
  await expect(page.getByRole("region", { name: "إجراءات عاجلة" })).toBeVisible();
  await expect(page.getByText("طلبات إفادة متأخرة (عدد الطلبات)")).toBeVisible();
  await expect(page.getByText(/موزعة على \d+ شكوى/)).toBeVisible();
  await page.goto("/admin/reports?period=90");
  await expect(page.getByRole("link", { name: /Excel/ })).toBeHidden();
  await page.getByText("تصدير", { exact: true }).first().click();
  await expect(page.getByRole("link", { name: /Excel/ })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "تم التحقق" })).toBeVisible();
  const scrolling = await page.evaluate(() => [...document.querySelectorAll("table")].filter((t) => { const w = t.parentElement!; return w.scrollWidth > w.clientWidth + 1; }).length);
  expect(scrolling).toBe(0);
});
