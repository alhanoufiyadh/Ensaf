import { expect, test } from "@playwright/test";

// Runs in the hosted-mode project: the judges area is the only quick way to try the demo roles there.
const CODE = "e2e-judge-code-7421";

test("judges area: private code, role choice, pre-filled sign-in without any password, role switching", async ({ page, context }) => {
  // Not configured for visitors: the page is reachable but only asks for a code, and a bad code is refused.
  await page.goto("/judges");
  await expect(page.getByRole("heading", { name: "دخول لجنة التحكيم" })).toBeVisible();
  await page.locator('input[name="code"]').fill("wrong-code");
  await page.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await expect(page.getByText("رمز الدخول غير صحيح أو لم يعد صالحًا.")).toBeVisible();

  // A role link without a pass is just the ordinary login page.
  await page.goto("/login?judge=admin%40ensaf.test");
  await expect(page.locator('input[name="password"]')).toBeEnabled();
  await expect(page.locator('input[name="ticket"]')).toHaveCount(0);

  await page.goto("/judges");
  await page.locator('input[name="code"]').fill(CODE);
  await page.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await expect(page.getByRole("heading", { name: "اختر الدور الذي تريد تجربته" })).toBeVisible();
  await expect(page.locator('a[href^="/login?judge="]')).toHaveCount(12);
  const html = await page.content();
  expect(html).not.toContain("Ensaf@2026");
  expect(html).not.toContain(CODE);
  expect((await context.cookies()).find((c) => c.name === "ensaf_judge")?.httpOnly).toBe(true);

  // Choose the manager: the form arrives filled in; the password field is masked and disabled.
  await page.locator('a[href="/login?judge=admin%40ensaf.test"]').click();
  await expect(page.locator('input[name="email_display"]')).toHaveValue("admin@ensaf.test");
  await expect(page.locator('input[name="password_display"]')).toBeDisabled();
  expect(await page.content()).not.toContain("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page).toHaveURL(/\/admin/);

  // Switch role from the account menu (judges session only).
  await page.locator('button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: "تبديل الدور التجريبي" }).click();
  await page.getByRole("menuitemradio", { name: /باحث — الاتصالات والتقنية/ }).click();
  await expect(page).toHaveURL(/\/researcher/);

  // Ending the judges access removes the switch menu on the next sign-in.
  await page.locator('button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: "تسجيل الخروج" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/judges");
  await page.getByRole("button", { name: /إنهاء وصول المحكّمين/ }).click();
  await expect(page.locator('input[name="code"]')).toBeVisible();
});

test("judges area: English LTR page, dark mode and a phone-width layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/judges");
  await page.locator('input[name="code"]').fill(CODE);
  await page.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.getByRole("heading", { name: "Choose the role you want to experience" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("ltr");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('a[href="/login?judge=yuki.tanaka%40example.test"]').click();
  await expect(page.getByText(/Judges session/)).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/beneficiary/);
});

test("judges area: the demonstration videos are served only with a judges pass, with range support", async ({ page, request }) => {
  const url = "/judges/media/ensaf-judges-demo-ar.mp4";
  // No pass: refused, and the video page sends the visitor to the code page. Unknown names are never served.
  expect((await request.get(url)).status()).toBe(401);
  expect((await request.get("/judges/media/..%2Fprisma%2Fensaf.db")).status()).toBe(404);
  expect((await request.get("/judges/media/other.mp4")).status()).toBe(404);
  await page.goto("/judges/video");
  await expect(page).toHaveURL(/\/judges$/);
  await expect(page.locator('input[name="code"]')).toBeVisible();

  await page.locator('input[name="code"]').fill(CODE);
  await page.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await page.getByRole("link", { name: /مشاهدة الفيديو التوضيحي/ }).click();
  await expect(page).toHaveURL(/\/judges\/video$/);
  await expect(page.getByRole("heading", { name: "عرض خاص وحصري للجنة التحكيم" })).toBeVisible();
  const ok = await page.request.get(url);
  expect(ok.status()).toBe(200);
  expect(ok.headers()["cache-control"]).toContain("no-store");
  const part = await page.request.get(url, { headers: { range: "bytes=2-5" } });
  expect(part.status()).toBe(206);
  expect(part.headers()["content-range"]).toBe("bytes 2-5/20");
  expect(await part.text()).toBe("2345");
});

test("one-time-code sign-in works on the hosted copy: the simulated code is visible only to a judges session", async ({ page, context }) => {
  const mobile = "0551000001"; // fictional beneficiary from the seed
  // Public visitor: the code step exists, but nothing reveals a code and a guess is refused.
  await page.goto("/login/otp");
  await page.locator('input[name="mobile"]').fill(mobile);
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
  await expect(page).toHaveURL(/\/login\/otp\/verify/);
  await expect(page.getByText("رمز التحقق هو")).toHaveCount(0);
  await page.locator('input[name="code"]').fill("000000");
  await page.getByRole("button", { name: "تحقق وادخل" }).click();
  await expect(page.getByText(/غير صحيح|المحاولات المتبقية/).first()).toBeVisible();
  await context.clearCookies();

  // Judges session: the simulated message is shown, and the code signs in.
  await page.goto("/judges");
  await page.locator('input[name="code"]').fill(CODE);
  await page.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await expect(page.getByRole("heading", { name: "اختر الدور الذي تريد تجربته" })).toBeVisible();
  await page.goto("/login/otp");
  await page.locator('input[name="mobile"]').fill(mobile);
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
  await expect(page.getByText("رمز التحقق هو")).toBeVisible();
  const code = (await page.locator("span.num").first().innerText()).trim();
  expect(code).toMatch(/^\d{6}$/);
  await page.locator('input[name="code"]').fill(code);
  await page.getByRole("button", { name: "تحقق وادخل" }).click();
  await expect(page).toHaveURL(/\/beneficiary/);
});

test("sign-in page: collapsed judges section opens, unlocks with the code, fills the form from a role card, and the plain sign-in page is unchanged", async ({ page }) => {
  await page.goto("/login");
  const sec = page.getByTestId("judge-section");
  await expect(sec).toBeVisible();
  await expect(sec).not.toHaveAttribute("open", "");
  await expect(page.getByLabel("البريد الإلكتروني")).toBeVisible();
  await sec.locator("summary").click();
  await expect(sec).toHaveAttribute("open", "");
  await expect(sec.getByText("استكشف إنصاف من منظور مختلف الأدوار")).toBeVisible();
  await sec.locator('input[name="code"]').fill("wrong-code");
  await sec.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await expect(page.getByText(/غير صحيح/)).toBeVisible();
  await sec.locator('input[name="code"]').fill(CODE);
  await sec.getByRole("button", { name: /فتح صفحة المحكّمين/ }).click();
  await expect(sec.locator('a[href^="/login?judge="]').first()).toBeVisible();
  await expect(page.getByTestId("judge-section")).toHaveAttribute("open", "");
  const cards = page.getByTestId("judge-section").locator('a[href^="/login?judge="]');
  expect(await cards.count()).toBeGreaterThanOrEqual(6);
  await cards.first().click();
  await expect(page.locator('input[name="email_display"]')).toHaveValue(/@/);
  await page.waitForSelector('input[name="ticket"]', { state: "attached" });
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page).toHaveURL(/\/beneficiary/);
});
