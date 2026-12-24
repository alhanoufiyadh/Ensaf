import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// Real free-plan translation calls with fictional text. The analysis dictionary tests make no external call at all.
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });

const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";
const KO_TITLE = "같은 요금이 두 번 청구되었습니다";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
const home = async (page: Page) => { await page.goto("/"); await page.addStyleTag({ content: ".brand-intro{display:none!important}" }); return page.locator("#assistant"); };
const serverActionPosts = (page: Page) => { const n = { count: 0 }; page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) n.count++; }); return n; };

test("analysis is shown in the language of the complaint, switches without any request, and never touches the translation target", async ({ page }) => {
  const demo = await home(page);
  const posts = serverActionPosts(page);
  await demo.locator("#assistant-text").fill(KO);
  const result = demo.locator('div[lang="ko"]:not([data-testid^="translate-"])').first();
  await expect(result).toContainText("요금 및 청구"); // category, in Korean, before any translation
  await expect(result).toContainText("완성도");
  const pct = (await result.locator('[role="progressbar"]').getAttribute("aria-valuenow"))!;
  await demo.getByRole("button", { name: "العربية", exact: true }).first().click(); // analysis language control: interface language
  await expect(demo.locator('div[lang="ar"]:not([data-testid^="translate-"])').first()).toContainText("الفوترة والرسوم");
  await expect(demo.locator('div[lang="ar"]:not([data-testid^="translate-"])').first().locator('[role="progressbar"]')).toHaveAttribute("aria-valuenow", pct);
  expect(posts.count).toBe(0); // switching language is local
  const panel = demo.getByTestId("translate-demo");
  await expect(panel.getByRole("radio", { name: "العربية" })).not.toBeChecked();
  await expect(panel.getByRole("radio", { name: "English" })).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar"); // the site language did not change
});

test("language detection: uncertain on mixed text, correctable by hand, silent on empty", async ({ page }) => {
  const demo = await home(page);
  const panel = demo.getByTestId("translate-demo");
  await expect(panel.getByText(/اللغة/)).toHaveCount(0); // nothing for empty input
  await demo.locator("#assistant-text").fill("اشتركت في باقة Sahab Fiber بسعر 199 SAR لكن الـ speed بطيء جداً وcustomer service لا يرد على الاطلاق");
  await expect(panel.getByText(/بلغات مختلطة/)).toBeVisible();
  await panel.getByLabel("تصحيح لغة النص الأصلي").selectOption("ar");
  await expect(panel.getByText(/حدّدتَها أنت/)).toBeVisible();
});

test("the external-service notice comes first; one click sends exactly one request; editing the original marks the translation outdated", async ({ page }) => {
  const demo = await home(page);
  const posts = serverActionPosts(page);
  const panel = demo.getByTestId("translate-demo");
  await demo.locator("#assistant-text").fill(KO);
  await panel.getByRole("group", { name: "번역 언어" }).getByText("English", { exact: true }).click();
  await panel.getByRole("button", { name: "번역", exact: true }).click();
  await expect(panel.getByRole("group", { name: "번역 및 개인정보" })).toBeVisible();
  await expect(panel.getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy");
  expect(posts.count).toBe(0); // nothing has left the browser yet
  const agree = panel.getByRole("button", { name: "동의하고 번역" });
  await agree.dblclick(); // repeated clicks
  await expect(panel.getByRole("tab", { name: "번역" })).toBeVisible({ timeout: 30000 });
  expect(posts.count).toBe(1);
  await expect(panel.getByText("기계 번역입니다. 계속하기 전에 검토해 주세요")).toBeVisible();
  await expect(demo).not.toContainText("i18n-ignore"); // no developer comment leaks into the page
  await expect(panel.getByText(/Cloudflare/)).toHaveCount(0); // no technical provider name in the beneficiary interface
  await demo.locator("#assistant-text").fill(KO + " وأطلب الاسترداد");
  await expect(panel.getByRole("alert").filter({ hasText: "최신이 아닙니다" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "다시 번역" })).toBeEnabled();
  expect((await demo.locator("#assistant-text").inputValue()).startsWith(KO)).toBe(true); // the original was never overwritten
});

test("graceful failure: quota exhausted keeps the local analysis and the original text", async ({ page }) => {
  const key = `translate.usage.${new Date().toISOString().slice(0, 10)}`;
  const value = JSON.stringify({ demo: 2500, form: 0, calls: 1, fallbacks: 0, groq: 500, groqDemo: 120 });
  await db.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  try {
    const demo = await home(page);
    const panel = demo.getByTestId("translate-demo");
    await demo.locator("#assistant-text").fill(KO);
    await panel.getByRole("group", { name: "번역 언어" }).getByText("English", { exact: true }).click();
    await panel.getByRole("button", { name: "번역", exact: true }).click();
    await panel.getByRole("button", { name: "동의하고 번역" }).click();
    await expect(panel.getByRole("alert")).toContainText("무료 한도", { timeout: 15000 });
    await expect(demo.locator('div[lang="ko"]:not([data-testid^="translate-"])').first()).toContainText("요금 및 청구"); // analysis still works
    await expect(demo.locator("#assistant-text")).toHaveValue(KO);
  } finally { await db.appSetting.delete({ where: { key } }).catch(() => {}); }
});

test("form: title and description are translated together, the draft keeps the translation and its approval, and edits invalidate it", async ({ page, browser }) => {
  test.setTimeout(150000);
  await login(page, "mohammed@example.test");
  await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await page.getByRole("option", { name: /سحاب/ }).click();
  await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByLabel("عنوان الشكوى").fill(KO_TITLE);
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill(KO);
  await page.getByLabel("تاريخ الواقعة").fill(new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10));
  const posts = serverActionPosts(page);
  const panel = page.getByTestId("translate-form");
  await panel.getByRole("group", { name: "번역 언어" }).getByText("العربية", { exact: true }).click();
  await panel.getByRole("button", { name: "번역", exact: true }).click();
  await panel.getByRole("button", { name: "동의하고 번역" }).click();
  await expect(panel.getByRole("tab", { name: "번역" })).toBeVisible({ timeout: 40000 });
  const translatedTitle = await panel.getByRole("textbox", { name: /번역된 제목/ }).inputValue();
  expect(translatedTitle).toMatch(/\p{Script=Arabic}/u);
  const beforeApprove = posts.count;
  await panel.getByRole("checkbox").check();
  await expect(page.getByText(/حفظ المسودة|حُفظت|آخر حفظ/).first()).toBeVisible();
  await page.waitForTimeout(1500); // the draft is saved after a short pause
  await page.reload();
  await page.getByRole("button", { name: "التالي" }).click(); // the draft reopens at the first step
  const restored = page.getByTestId("translate-form");
  await expect(restored.getByRole("textbox", { name: /번역된 제목/ })).toHaveValue(translatedTitle);
  await expect(restored.getByRole("checkbox")).toBeChecked(); // approval restored with the draft
  await restored.getByRole("tab", { name: "원문" }).click();
  await expect(restored.getByText("같은 데이터").first()).toBeVisible();
  // changing the original after approval makes the translation outdated and un-approved
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill(KO + " 감사합니다.");
  await expect(restored.getByRole("alert").filter({ hasText: "최신이 아닙니다" })).toBeVisible();
  await expect(restored.getByRole("checkbox")).toBeDisabled();
  await page.getByRole("button", { name: "التالي" }).click();
  await expect(page.getByText("وافق على الترجمة أو تجاهلها قبل المتابعة.").first()).toBeVisible();
  // restore the original text, retranslate is not needed: approving the (unchanged) translation again is enough
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill(KO);
  await expect(restored.getByRole("checkbox")).toBeEnabled();
  await restored.getByRole("checkbox").check();
  expect(posts.count).toBeGreaterThan(beforeApprove - 1);
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("button", { name: "التالي" }).click();
  await expect(page.getByText("الترجمة المعتمدة")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "إرسال الشكوى" }).click();
  await page.waitForURL(/\/beneficiary\/complaints\/\d+\/submitted/);
  const id = Number(page.url().match(/complaints\/(\d+)/)![1]);
  const row = await db.complaint.findUniqueOrThrow({ where: { id } });
  expect(row.originalSubject).toBe(KO_TITLE);
  expect(row.subject).toBe(translatedTitle);
  expect(row.originalDescription).toBe(KO);
  expect(row.originalLanguage).toBe("ko");
  expect(row.translationTarget).toBe("ar");
  expect(row.description).toMatch(/39/);
  // the draft is gone after submission, so the translation is not left behind
  expect((await db.complaintDraft.findUnique({ where: { userId: row.beneficiaryId } }))?.fields ?? null).toBeNull();

  // researcher assigned to the complaint can switch between both texts; another beneficiary and an anonymous visitor cannot open it
  const fahad = await db.user.findUniqueOrThrow({ where: { email: "fahad.q@ensaf.test" } });
  await db.complaint.update({ where: { id }, data: { researcherId: fahad.id } });
  const researcher = await browser.newPage();
  await login(researcher, "fahad.q@ensaf.test");
  await researcher.goto(`/researcher/complaints/${id}`);
  const toggle = researcher.getByTestId("complaint-text-toggle");
  await expect(toggle).toContainText("ترجمة آلية");
  await expect(toggle.getByTestId("translated-text")).toContainText(translatedTitle);
  await toggle.getByRole("tab", { name: "النص الأصلي" }).click();
  await expect(toggle.getByTestId("original-text")).toContainText(KO_TITLE);
  await expect(toggle.getByTestId("original-text")).toContainText("같은 데이터");
  await researcher.close();
  const other = await browser.newPage();
  await login(other, "amina@example.test");
  const denied = await other.goto(`/beneficiary/complaints/${id}`);
  expect([403, 404]).toContain(denied!.status()); // not her complaint
  await other.close();
  const anon = await browser.newPage();
  await anon.goto(`/admin/complaints/${id}`);
  await expect(anon).toHaveURL(/\/login/);
  await anon.close();
});

test("form mode keeps working for a signed-in beneficiary when the public demonstration budget is used up", async ({ page }) => {
  const key = `translate.usage.${new Date().toISOString().slice(0, 10)}`;
  const value = JSON.stringify({ demo: 2500, form: 0, calls: 1, fallbacks: 0 });
  await db.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  try {
    await login(page, "amina@example.test");
    await page.goto("/beneficiary/complaints/new?sector=TELECOM");
    await page.getByRole("button", { name: "مقدم الخدمة" }).click();
    await page.getByRole("option", { name: /سحاب/ }).click();
    await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
    await page.getByRole("button", { name: "التالي" }).click();
    await page.getByLabel("عنوان الشكوى").fill("charged twice for my monthly plan");
    await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill("Sahab Telecom a prélevé 39 SAR deux fois le 15 décembre 2026 pour le même forfait. J'ai appelé deux fois le service client.");
    const panel = page.getByTestId("translate-form");
    await panel.getByRole("group", { name: "Langue de traduction" }).getByText("العربية", { exact: true }).click();
    await panel.getByRole("button", { name: "Traduire", exact: true }).click();
    await panel.getByRole("button", { name: "Accepter et traduire" }).click();
    await expect(panel.getByRole("tab", { name: "Traduction" })).toBeVisible({ timeout: 40000 });
  } finally { await db.appSetting.delete({ where: { key } }).catch(() => {}); }
});
