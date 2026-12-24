import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// These tests call the real free-plan translation service with fictional text (a few hundred Neurons in total).
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });

const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";

/** A draft left behind by an earlier test (autosave can land after a test ends) would restore into the next form. */
async function clearDraft(email: string) {
  const u = await db.user.findUnique({ where: { email } });
  if (u) await db.complaintDraft.deleteMany({ where: { userId: u.id } });
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
const todayKey = () => `translate.usage.${new Date().toISOString().slice(0, 10)}`;

test("homepage: nothing is preselected, translation starts only on click, original and translation can be switched, analysis follows", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const demo = page.locator("#assistant");
  const panel = demo.getByTestId("translate-demo");
  await demo.locator("#assistant-text").fill(KO);
  await expect(panel.locator("bdi").filter({ hasText: "한국어" })).toBeVisible(); // detected-language badge
  await expect(panel.getByRole("radio", { name: "العربية" })).not.toBeChecked();
  await expect(panel.getByRole("radio", { name: "English" })).not.toBeChecked();
  const translate = panel.getByRole("button", { name: "번역", exact: true });
  await expect(translate).toBeDisabled();
  await panel.getByRole("group", { name: "번역 언어" }).getByText("English", { exact: true }).click();
  await expect(translate).toBeEnabled();
  await expect(panel.getByRole("tab")).toHaveCount(0); // not translated until the button is pressed
  await translate.click();
  await panel.getByRole("button", { name: "동의하고 번역" }).click(); // first use: the notice about the external service
  await expect(panel.getByRole("tab", { name: "번역" })).toBeVisible({ timeout: 30000 });
  const translated = panel.getByRole("textbox", { name: /번역\(수정 가능\)/ });
  await expect(translated).toHaveValue(/39 SAR/);
  await expect(translated).toHaveValue(/2026/);
  await expect(demo.locator('div[lang="ko"]:not([data-testid^="translate-"])').first()).toContainText("요금 및 청구"); // the analysis is in the complaint's own language by default
  await demo.getByRole("button", { name: "العربية", exact: true }).first().click();
  await expect(demo.locator('div[lang="ar"]:not([data-testid^="translate-"])').first()).toContainText("الفوترة والرسوم");
  await panel.getByRole("tab", { name: "원문" }).click();
  await expect(panel.getByText("Sahab Telecom이").first()).toBeVisible();
  // the visitor can change the target and translate again without retyping
  await panel.getByRole("group", { name: "번역 언어" }).getByText("العربية", { exact: true }).click();
  await panel.getByRole("button", { name: "다시 번역" }).click();
  await expect(panel.getByRole("textbox", { name: /번역\(수정 가능\)/ })).toHaveValue(/ريال/, { timeout: 30000 });
  // nothing is kept after a reload
  await page.reload();
  await expect(page.locator("#assistant-text")).toHaveValue("");
});

test("homepage: same-language text, empty target and an exhausted daily budget give clear messages", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const panel = page.locator("#assistant").getByTestId("translate-demo");
  await page.locator("#assistant-text").fill("Sahab Telecom charged me 39 SAR twice on 15 December 2026 for the same data package.");
  await panel.getByRole("group", { name: "لغة الترجمة" }).getByText("English", { exact: true }).click(); // English text: the controls stay in the interface language
  await expect(panel.getByText(/مكتوب بهذه اللغة بالفعل/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "ترجمة", exact: true })).toBeDisabled();
  await db.appSetting.upsert({ where: { key: todayKey() }, create: { key: todayKey(), value: JSON.stringify({ demo: 2500, form: 0, calls: 1, fallbacks: 0, groq: 500, groqDemo: 120 }) }, update: { value: JSON.stringify({ demo: 2500, form: 0, calls: 1, fallbacks: 0, groq: 500, groqDemo: 120 }) } });
  await page.locator("#assistant-text").fill(KO);
  await panel.getByRole("group", { name: "번역 언어" }).getByText("English", { exact: true }).click();
  await panel.getByRole("button", { name: "번역", exact: true }).click();
  await panel.getByRole("button", { name: "동의하고 번역" }).click();
  await expect(panel.getByRole("alert")).toContainText("무료 한도", { timeout: 15000 });
  await expect(page.locator("#assistant-text")).toHaveValue(KO); // the text is untouched and the demo still works
  await db.appSetting.delete({ where: { key: todayKey() } });
});

test("complaint form: the translation must be approved, both texts are stored, and staff can read the original", async ({ page, browser }) => {
  await clearDraft("mohammed@example.test");
  await login(page, "mohammed@example.test");
  await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await page.getByRole("option", { name: /سحاب/ }).click();
  await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByLabel("عنوان الشكوى").fill("خصم مزدوج لقيمة الباقة الشهرية");
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill(KO);
  const panel = page.getByTestId("translate-form");
  await expect(panel.getByRole("radio", { name: "العربية" })).not.toBeChecked();
  await expect(panel.getByRole("radio", { name: "English" })).not.toBeChecked();
  await page.getByLabel("تاريخ الواقعة").fill(new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10));
  await panel.getByRole("group", { name: "번역 언어" }).getByText("العربية", { exact: true }).click();
  await panel.getByRole("button", { name: "번역", exact: true }).click();
  await panel.getByRole("button", { name: "동의하고 번역" }).click();
  await expect(panel.getByRole("tab", { name: "번역" })).toBeVisible({ timeout: 30000 });
  // continuing without approving is blocked
  await page.getByRole("button", { name: "التالي" }).click();
  await expect(page.getByText("계속하기 전에 번역을 승인하거나 삭제하세요.").first()).toBeVisible();
  await panel.getByRole("textbox", { name: /번역\(수정 가능\)/ }).fill((await panel.getByRole("textbox", { name: /번역\(수정 가능\)/ }).inputValue()) + " أرجو مراجعة الفاتورة.");
  await panel.getByRole("checkbox").check();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("button", { name: "التالي" }).click(); // attachments are optional
  await expect(page.getByText("الترجمة المعتمدة")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "إرسال الشكوى" }).click();
  await page.waitForURL(/\/beneficiary\/complaints\/\d+\/submitted/);
  const id = Number(page.url().match(/complaints\/(\d+)/)![1]);
  const row = await db.complaint.findUniqueOrThrow({ where: { id } });
  expect(row.originalDescription).toBe(KO);
  expect(row.originalLanguage).toBe("ko");
  expect(row.translationTarget).toBe("ar");
  expect(row.description).toContain("أرجو مراجعة الفاتورة.");
  expect(row.description).toMatch(/39/);
  expect(row.translatedAt).not.toBeNull();
  // an authorised staff member sees both texts
  const staff = await browser.newPage();
  await login(staff, "admin@ensaf.test");
  await staff.goto(`/admin/complaints/${id}`);
  await expect(staff.getByTestId("translated-text")).toContainText("أرجو مراجعة الفاتورة.");
  await staff.getByRole("tab", { name: "النص الأصلي" }).click();
  await expect(staff.getByTestId("original-text")).toContainText("Sahab Telecom이");
  await expect(staff.getByTestId("original-text")).toContainText("같은 데이터");
  await expect(staff.getByTestId("complaint-text-toggle")).toContainText("ترجمة آلية");
  await staff.close();
});

test("complaint form: translation stays optional and the original can be submitted as written", async ({ page }) => {
  await login(page, "amina@example.test");
  await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await page.getByRole("option", { name: /سحاب/ }).click();
  await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByLabel("عنوان الشكوى").fill("رسوم مكررة بدون ترجمة");
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill("وجدت رسومًا مكررة في فاتورة الاشتراك وأرغب بمراجعة المبلغ المفوتر هذا الشهر.");
  await page.getByLabel("تاريخ الواقعة").fill(new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10));
  // a translation left in this account's draft by an earlier session is outdated now: the original can still be submitted by discarding it
  const leftover = page.getByRole("button", { name: "تجاهل الترجمة وإرسال النص الأصلي" });
  if (await leftover.isVisible()) await leftover.click();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "إرسال الشكوى" }).click();
  await page.waitForURL(/\/beneficiary\/complaints\/\d+\/submitted/);
  const id = Number(page.url().match(/complaints\/(\d+)/)![1]);
  const row = await db.complaint.findUniqueOrThrow({ where: { id } });
  expect(row.originalDescription).toBeNull();
  expect(row.translationTarget).toBeNull();
});
