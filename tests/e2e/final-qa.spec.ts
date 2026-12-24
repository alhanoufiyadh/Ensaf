import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// Targeted checks for the final QA pass. Only the copy/warning test calls the translation service (one request, about 35 Neurons).
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });
test.afterEach(() => clearDraft("mohammed@example.test"));

const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";
const AR_TEXT = "خصموا مني مرتين قيمة الباقة الأساسية من رصيدي وكلمت خدمة العملاء ما ردوا علي وتضررت من ذلك كثيراً في عملي";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
async function clearDraft(email: string) {
  const u = await db.user.findUnique({ where: { email } });
  if (u) await db.complaintDraft.deleteMany({ where: { userId: u.id } });
}
async function toDetailsStep(page: Page, reload = true) {
  if (reload) await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "مقدم الخدمة" }).click();
  await page.getByRole("option", { name: /سحاب/ }).click();
  await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await page.getByRole("button", { name: "التالي" }).click();
}

test("hero and complaint field announce multilingual input in Arabic and English, whatever the site language", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const callout = page.getByTestId("multilingual-callout");
  await expect(callout).toContainText("لغتك ليست عائقًا.");
  await expect(callout).toContainText("translate your complaint into Arabic or English"); // the other language is always present too
  await expect(page.locator("#assistant").getByTestId("multilingual-note")).toContainText("complaints are accepted in many languages");
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  await expect(callout).toContainText("اكتب شكواك بلغتك وترجمها إلى العربية أو الإنجليزية"); // still both after switching the site language
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("the guide and evaluation routes are gone, while demo sign-in remains", async ({ page }) => {
  for (const path of ["/guide", "/evaluation"]) expect((await page.goto(path))!.status(), path).toBe(404);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /مدير الشكاوى/ })).toBeVisible();
});

test("legal department opens on what needs action, not on an empty New tab", async ({ page }) => {
  await login(page, "legal@ensaf.test");
  await page.goto("/department");
  await expect(page.getByText("تُعرض الطلبات المتأخرة فقط.")).toBeVisible();
  await expect(page.locator("main a[href^='/department/requests/']").first()).toBeVisible();
  await page.getByRole("link", { name: /^جديد/ }).first().click(); // the tabs still work
  await expect(page).toHaveURL(/tab=new/);
});

test("researcher sees the primary action before the long assistant recommendations", async ({ page }) => {
  const row = await db.complaint.findFirst({ where: { status: "ASSIGNED", researcherId: { not: null } }, include: { researcher: true } });
  expect(row, "the seed has an assigned complaint").not.toBeNull();
  await login(page, row!.researcher!.email);
  await page.goto(`/researcher/complaints/${row!.id}`);
  const start = page.getByRole("button", { name: "بدء الدراسة" });
  const assistant = page.getByText("مساعد الباحث: ملخص واقتراحات ومسودات");
  await expect(start).toBeVisible();
  await expect(assistant).toBeVisible();
  const order = await start.evaluate((a, b) => a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING, await assistant.elementHandle());
  expect(order).toBeTruthy(); // the assistant comes after the action
});

test("complaint form: values already in their own fields are not reported as missing", async ({ page }) => {
  await clearDraft("mohammed@example.test");
  await login(page, "mohammed@example.test");
  await toDetailsStep(page);
  await page.getByLabel("عنوان الشكوى").fill("خصم مزدوج لقيمة الباقة الشهرية");
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill(AR_TEXT);
  await expect(page.getByTestId("multilingual-note")).toBeVisible();
  await page.getByText("مساعد إنصاف: مراجعة سريعة لوصفك").click();
  const review = page.locator("details", { hasText: "مساعد إنصاف: مراجعة سريعة" });
  await expect(review).toContainText("رقم بلاغك لدى مقدم الخدمة");
  await expect(review).toContainText("تاريخ الحادثة");
  await page.getByLabel("رقم البلاغ لدى مقدم الخدمة").fill("INC-445566");
  await expect(review).not.toContainText("رقم بلاغك لدى مقدم الخدمة");
  await page.getByLabel("تاريخ الواقعة").fill(new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10));
  await expect(review).not.toContainText("تاريخ الحادثة");
  await page.getByLabel("رقم البلاغ لدى مقدم الخدمة").fill("");
  await expect(review).toContainText("رقم بلاغك لدى مقدم الخدمة"); // clearing the field brings the reminder back
});

test("text written in the public assistant is carried into the complaint form once, through this tab only", async ({ page }) => {
  await clearDraft("mohammed@example.test");
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const box = page.locator("#assistant-text");
  await box.fill(AR_TEXT);
  await page.getByTestId("carry-to-form").click();
  await page.waitForURL(/\/login\?next=/);
  const stored = await page.evaluate(() => sessionStorage.getItem("ensaf.assistant.handoff"));
  expect(stored).toContain("خصموا مني");
  await page.getByLabel("البريد الإلكتروني").fill("mohammed@example.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL(/\/beneficiary\/complaints\/new/); // straight to the form, not the dashboard
  await toDetailsStep(page, false);
  await expect(page.getByRole("textbox", { name: "تفاصيل الشكوى" })).toHaveValue(AR_TEXT);
  await expect(page.getByText("نُقل نص شكواك من المساعد")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("ensaf.assistant.handoff"))).toBeNull(); // removed as soon as it was used
  await clearDraft("mohammed@example.test");
});

test("translation warnings follow the edits, and the copy button copies the edited text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const demo = page.locator("#assistant");
  await demo.locator("#assistant-text").fill(KO);
  const panel = demo.getByTestId("translate-demo");
  await panel.getByRole("group", { name: "번역 언어" }).getByText("English", { exact: true }).click();
  await panel.getByRole("button", { name: "번역", exact: true }).click();
  const agree = panel.getByRole("button", { name: "동의하고 번역" });
  if (await agree.isVisible().catch(() => false)) await agree.click();
  const area = panel.getByRole("textbox", { name: /번역\(수정 가능\)/ });
  await expect(area).toHaveValue(/39/, { timeout: 40000 });
  const original = await area.inputValue();
  const numbers = panel.getByText("숫자를 확인하세요");
  await expect(numbers).toHaveCount(0);
  await area.fill(original.replace(/39( SAR)?/, "the fee"));
  await expect(numbers).toBeVisible(); // an edit that loses the amount raises the warning
  await area.fill(original);
  await expect(numbers).toHaveCount(0); // putting it back removes it, with no request
  const edited = original + " Please also check my invoice.";
  await area.fill(edited);
  await panel.getByTestId("copy-translation").click();
  await expect(panel.getByTestId("copy-translation")).toContainText("복사됨");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(edited); // the edited text, not the first machine version
  await expect(panel.getByTestId("copy-translation")).toContainText("번역 복사", { timeout: 5000 });
});

test("assistant text never overwrites a draft: the person chooses", async ({ page }) => {
  await clearDraft("mohammed@example.test");
  await login(page, "mohammed@example.test");
  await toDetailsStep(page);
  await page.getByRole("textbox", { name: "تفاصيل الشكوى" }).fill("هذا وصف محفوظ في مسودتي قبل أن أستخدم المساعد.");
  await page.waitForTimeout(1800); // the draft is saved shortly after typing
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  await page.locator("#assistant-text").fill(AR_TEXT);
  await page.getByTestId("carry-to-form").click();
  await page.waitForURL(/\/beneficiary\/complaints\/new/);
  await expect(page.getByTestId("handoff-conflict")).toBeVisible();
  await page.getByTestId("handoff-keep").click();
  await toDetailsStep(page, false);
  await expect(page.getByRole("textbox", { name: "تفاصيل الشكوى" })).toHaveValue("هذا وصف محفوظ في مسودتي قبل أن أستخدم المساعد.");
  await clearDraft("mohammed@example.test");
});

test("a restored translation offers separate copy buttons for the title and the description, with no request", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await clearDraft("mohammed@example.test");
  const user = await db.user.findUniqueOrThrow({ where: { email: "mohammed@example.test" } });
  const provider = await db.serviceProvider.findFirstOrThrow({ where: { sector: "TELECOM", isActive: true } });
  const category = await db.complaintCategory.findFirstOrThrow({ where: { isActive: true } });
  const tr = JSON.stringify({ v: 1, target: "en", lang: "ko", text: "Charged twice for the same plan.", title: "Double charge", srcText: "같은 요금이 두 번 청구되었습니다.", srcTitle: "이중 청구" });
  await db.complaintDraft.upsert({ where: { userId: user.id }, create: { userId: user.id, fields: JSON.stringify({ sector: "TELECOM", providerId: String(provider.id), categoryId: String(category.id), subject: "이중 청구", description: "같은 요금이 두 번 청구되었습니다.", tr }) }, update: { fields: JSON.stringify({ sector: "TELECOM", providerId: String(provider.id), categoryId: String(category.id), subject: "이중 청구", description: "같은 요금이 두 번 청구되었습니다.", tr }) } });
  await login(page, "mohammed@example.test");
  let requests = 0;
  page.on("request", (r) => { if (r.method() === "POST") requests++; });
  await page.goto("/beneficiary/complaints/new?sector=TELECOM");
  await page.getByRole("button", { name: "التالي" }).click();
  const title = page.getByTestId("copy-title");
  await expect(title).toBeVisible({ timeout: 15000 });
  const before = requests;
  await title.click();
  await expect(title).toContainText("복사됨");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Double charge");
  await page.getByTestId("copy-translation").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Charged twice for the same plan.");
  expect(requests).toBe(before); // copying makes no request
  await clearDraft("mohammed@example.test");
});

test("manager dashboard lists unassigned complaints first, with links; recurring alerts link to complaints and need a human to be confirmed", async ({ page }) => {
  await login(page, "admin@ensaf.test");
  await page.goto("/admin");
  const act = page.locator("#act-first");
  await expect(act).toContainText("ابدأ بهذه");
  await expect(act.locator("a[href^='/admin/complaints/']").first()).toBeVisible();
  expect(await act.locator("li").count()).toBeLessThanOrEqual(6);
  // two or more complaints about the same provider/category in 30 days make a detected pattern
  const provider = await db.serviceProvider.findFirstOrThrow({ where: { sector: "TELECOM" } });
  const category = await db.complaintCategory.findFirstOrThrow({});
  const sample = await db.complaint.findFirstOrThrow({});
  for (let i = 0; i < 3; i++) await db.complaint.create({ data: { ...Object.fromEntries(Object.entries(sample).filter(([k]) => !["id", "referenceNo"].includes(k))), referenceNo: `ENS-2026-9${i}0001`, providerId: provider.id, categoryId: category.id, status: "SUBMITTED", submittedAt: new Date() } as never });
  await page.goto("/admin/early-warning");
  const card = page.locator("[data-testid^='pattern-recurring-']").first();
  await expect(card).toContainText("نمط مرصود تلقائياً");
  await expect(page.locator("a[href*='category='][href*='provider=']").first()).toBeVisible();
  await card.getByLabel(/لماذا تُعد مشكلة منهجية/).fill("راجعت الشكاوى ووجدت السبب نفسه في الفاتورة.");
  await card.getByTestId("systemic-confirm").click();
  await expect(card).toContainText("مشكلة منهجية مؤكَّدة");
  expect(await db.auditLog.count({ where: { action: "SYSTEMIC_CONFIRMED" } })).toBe(1);
  await card.getByTestId("systemic-withdraw").click();
  await expect(card).toContainText("نمط مرصود تلقائياً");
  await db.complaint.deleteMany({ where: { referenceNo: { startsWith: "ENS-2026-9" } } });
});

test("the Japanese visitor demo account signs in with one click and opens in English; role switching still works", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /مستفيد زائر \(اليابان\)/ }).click();
  await page.waitForURL(/\/beneficiary/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("Yuki Tanaka").first()).toBeVisible();
  const u = await db.user.findUniqueOrThrow({ where: { email: "yuki.tanaka@example.test" } });
  expect(u).toMatchObject({ role: "BENEFICIARY", identityType: "PASSPORT", isVisitor: true });
  // staff see the account as a visitor, and it cannot open staff areas
  expect((await page.goto("/admin"))!.url()).not.toMatch(/\/admin$/);
});
