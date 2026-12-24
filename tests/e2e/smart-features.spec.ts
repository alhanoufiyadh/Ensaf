import { expect, test } from "@playwright/test";

test("homepage assistant demo analyses Arabic, English and sensitive text without storing it", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const demo = page.locator("#assistant");
  await demo.scrollIntoViewIfNeeded();
  const box = demo.locator("#assistant-text");
  await box.fill("خصموا مني مرتين قيمة الباقة ٣٩ ريال من رصيدي والنت ضعيف، وكلمت خدمة العملاء ما ردوا علي من يوم الأحد.");
  await expect(demo.getByText("الفوترة والرسوم")).toBeVisible();
  await expect(demo.getByRole("progressbar")).toBeVisible();
  await box.fill("There has been no electricity at my home since yesterday and the company has not answered my calls. I reported it, ticket INC-88123.");
  await expect(demo.getByText(/انقطاع الخدمة|Service outage/).first()).toBeVisible(); // an English text is analysed and shown in English by default
  await box.fill("طلبي لم يصل منذ أسبوعين، رقم هويتي 1012345678 وجوالي 0551234567، ارجو الاسترجاع.");
  await expect(demo.getByRole("alert")).toContainText("حساسة");
  await expect(demo.getByText("1012345678")).toHaveCount(1); // only inside the user's own textarea value, never in the analysis
  await expect(demo.locator("textarea")).toHaveValue(/1012345678/);
  await expect(demo.getByText("نموذجاً لغوياً").first()).toBeVisible(); // honest disclosure
});

test("an administrator on the homepage gets role-appropriate actions, not 'submit' links to the dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  await expect(page.getByRole("link", { name: "مراجعة الشكاوى الواردة" })).toHaveAttribute("href", "/admin/complaints");
  await expect(page.getByRole("link", { name: "مركز الإنذار المبكر" }).first()).toHaveAttribute("href", "/admin/early-warning");
});

test("early warning alerts open filtered lists whose size matches the alert", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/admin/early-warning");
  const rows = page.locator("ul[aria-label] > li");
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(rows.first()).toContainText("سبب التنبيه");
  await expect(rows.first()).toContainText("الإجراء المقترح");
  const link = rows.filter({ hasText: /طلب إفادة متأخر/ }).locator("a");
  if (await link.count()) {
    const n = Number((await link.locator("h2").innerText()).match(/\d+/)![0]);
    await link.click();
    await expect(page).toHaveURL(/overdue=requests/);
    await expect(page.locator("tbody tr")).toHaveCount(n);
  }
  // Thresholds are read-only for the shared demo account.
  await page.goto("/admin/early-warning");
  await expect(page.locator('input[name="soonDays"]')).toBeDisabled();
});

test("report KPIs follow the filters and link to matching complaints", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/admin/reports?period=30");
  const section = page.locator("#mgmt-title").locator("xpath=..");
  await expect(section.getByText("متوسط مدة المعالجة")).toBeVisible();
  const card = section.getByRole("link", { name: /الشكاوى ضمن المرشحات/ });
  const total = Number((await card.innerText()).match(/\d+/)![0]);
  await card.click();
  await expect(page).toHaveURL(/tab=all/);
  await expect(page.getByRole("tab", { name: /الكل/ }).or(page.getByRole("link", { name: /الكل/ })).first()).toContainText(String(total));
});
