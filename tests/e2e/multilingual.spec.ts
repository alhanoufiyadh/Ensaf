import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { SAMPLES } from "../fixtures/complaints";

// Public assistant, homepage callout, removal of evaluator elements and the generated analysis languages. Thai is produced
// once through the real free-plan service (about 130 Neurons) and then read from the cache; the rest is local.
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });

const home = async (page: Page) => { await page.goto("/"); await page.addStyleTag({ content: ".brand-intro{display:none!important}" }); return page.locator("#assistant"); };
const posts = (page: Page) => { const n = { count: 0 }; page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) n.count++; }); return n; };
const usageKey = () => `translate.usage.${new Date().toISOString().slice(0, 10)}`;

test("the assistant starts empty: no samples, no prefilled text, no invented results", async ({ page }) => {
  const demo = await home(page);
  await expect(demo.getByRole("heading", { name: "المساعد الذكي للشكاوى" })).toBeVisible();
  await expect(demo.locator("#assistant-text")).toHaveValue("");
  for (const name of ["نموذج بالعامية", "نموذج إنجليزي", "نموذج ببيانات حساسة"]) await expect(demo.getByRole("button", { name })).toHaveCount(0);
  await expect(demo.getByRole("button", { name: "مسح" })).toHaveCount(0); // Clear appears only once there is text
  await expect(demo.getByRole("progressbar")).toHaveCount(0);
  await expect(demo.getByText(/وصف المشكلة|Describe the problem/).first()).toBeVisible(); // the minimal empty state
  await demo.locator("#assistant-text").fill("لا يوجد كهرباء في منزلي منذ أمس والشركة لم ترد على اتصالاتي.");
  await expect(demo.getByRole("button", { name: "مسح" })).toBeVisible();
  await demo.getByRole("button", { name: "مسح" }).click();
  await expect(demo.locator("#assistant-text")).toHaveValue("");
  await expect(demo.getByText(/تجريب|Demonstration|Sample complaint/i)).toHaveCount(0);
  // Neither translation target is chosen for the visitor.
  for (const radio of await demo.getByRole("radio").all()) await expect(radio).not.toBeChecked();
});

test("English interface: assistant title and empty state", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  const demo = page.locator("#assistant");
  await expect(demo.getByRole("heading", { name: "Smart Complaint Assistant" })).toBeVisible();
  await expect(page.getByTestId("multilingual-callout")).toContainText("Your language is no barrier.");
  await expect(page.getByTestId("multilingual-callout")).toContainText("Write in your own language. Translate your complaint into Arabic or English if you wish.");
});

test("homepage multilingual statement leads to the assistant", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const callout = page.getByTestId("multilingual-callout");
  await expect(callout).toContainText("لغتك ليست عائقًا.");
  await expect(callout).toContainText("اكتب شكواك بلغتك، وتُرجمها إلى العربية أو الإنجليزية إن أردت.");
  await expect(callout).toContainText("Write in your own language and translate your complaint into Arabic or English.");
  await callout.getByRole("link", { name: "جرّب المساعد" }).click();
  await expect(page.locator("#assistant-title")).toBeInViewport({ timeout: 8000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("no evaluator or competition elements on the public pages, while demo sign-in and role switching stay", async ({ page }) => {
  for (const path of ["/", "/login", "/register", "/privacy"]) {
    await page.goto(path);
    await expect(page.locator('a[href="/guide"], a[href="/evaluation"]'), path).toHaveCount(0);
    const text = await page.locator("body").innerText();
    for (const word of ["دليل المحكّمين", "دليل عرض", "تقيّم المنصة", "تقييم المنصة", "Evaluator guide", "Evaluating the platform", "المحكّم"]) expect(text, `${path}: ${word}`).not.toContain(word);
  }
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /مدير الشكاوى/ })).toBeVisible(); // demo credentials remain on the login page
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.getByRole("button", { name: /مدير الشكاوى/ }).first().click(); // the user menu
  await page.getByRole("menuitem", { name: "تبديل الدور التجريبي" }).click();
  await page.getByRole("menuitemradio", { name: /باحث/ }).first().click();
  await page.waitForURL(/\/researcher/);
  await page.getByRole("button", { name: /باحث/ }).first().click();
  await expect(page.getByRole("menuitem", { name: "تسجيل الخروج" })).toBeVisible(); // sign out is still there
});

test.skip(!process.env.LIVE_TRANSLATION, "needs the real service to generate the Thai labels; run with LIVE_TRANSLATION=1");
test("Thai complaint: analysed from the original, shown in Thai through the generated labels, switchable without any request", async ({ page }) => {
  const demo = await home(page);
  const n = posts(page);
  await demo.locator("#assistant-text").fill(SAMPLES.th);
  const thai = demo.locator('div[lang="th"]:not([data-testid^="translate-"])').first();
  await expect(thai).toContainText("โทรคมนาคม", { timeout: 60000 }); // sector label in Thai
  const pct = await thai.locator('[role="progressbar"]').getAttribute("aria-valuenow");
  const afterLoad = n.count;
  expect(afterLoad).toBe(1); // the labels were requested once; no complaint text goes with that request
  await demo.getByRole("button", { name: "العربية", exact: true }).first().click();
  const ar = demo.locator('div[lang="ar"]:not([data-testid^="translate-"])').first();
  await expect(ar).toContainText("الاتصالات");
  await expect(ar.locator('[role="progressbar"]')).toHaveAttribute("aria-valuenow", pct!); // same score in every language
  await demo.getByRole("button", { name: "ไทย", exact: true }).click();
  await expect(thai).toBeVisible();
  expect(n.count).toBe(afterLoad); // switching the analysis language makes no request
  // The translation target is untouched by the analysis language.
  for (const radio of await demo.getByRole("radio").all()) await expect(radio).not.toBeChecked();
  // Stored labels are generic.
  const row = await db.appSetting.findUnique({ where: { key: "ui.dict.v1.th" } });
  expect(row).not.toBeNull();
  expect(row!.value).not.toMatch(/Sahab|39|ธันวาคม/);
});

test("a second visit reads the cached labels: the usage counter does not move", async ({ page }) => {
  const before = JSON.parse((await db.appSetting.findUnique({ where: { key: usageKey() } }))!.value).calls;
  const demo = await home(page);
  await demo.locator("#assistant-text").fill(SAMPLES.th);
  await expect(demo.locator('div[lang="th"]:not([data-testid^="translate-"])').first()).toContainText("โทรคมนาคม", { timeout: 20000 });
  const after = JSON.parse((await db.appSetting.findUnique({ where: { key: usageKey() } }))!.value).calls;
  expect(after).toBe(before);
});

test("Thai complaint translated to English on request; analysis language and target stay independent", async ({ page }) => {
  const demo = await home(page);
  await demo.locator("#assistant-text").fill(SAMPLES.th);
  const panel = demo.getByTestId("translate-demo");
  await expect(panel).toContainText("ไทย");
  await panel.getByRole("group", { name: "لغة الترجمة" }).getByText("English", { exact: true }).click();
  await panel.getByRole("button", { name: "ترجمة", exact: true }).click();
  const agree = panel.getByRole("button", { name: "موافق، ترجم" });
  if (await agree.isVisible().catch(() => false)) await agree.click();
  await expect(panel.locator("textarea")).toHaveValue(/39/, { timeout: 40000 });
  await expect(demo.locator('div[lang="th"]:not([data-testid^="translate-"])').first()).toBeVisible(); // the analysis stays in the complaint's language
  await expect(panel.getByRole("radio", { name: "English" })).toBeChecked();
  await expect(demo.locator("#assistant-text")).toHaveValue(SAMPLES.th); // original untouched
});

test("quota exhausted while preparing a language: local analysis stays, the interface language is used, with a clear message and retry", async ({ page }) => {
  const key = usageKey();
  const prev = await db.appSetting.findUnique({ where: { key } });
  await db.appSetting.upsert({ where: { key }, create: { key, value: JSON.stringify({ demo: 2500, form: 0, calls: 99, fallbacks: 0 }) }, update: { value: JSON.stringify({ demo: 2500, form: 0, calls: 99, fallbacks: 0 }) } });
  try {
    const demo = await home(page);
    await demo.locator("#assistant-text").fill(SAMPLES.pt);
    await expect(demo.getByRole("alert").filter({ hasText: "حدّها اليومي" })).toBeVisible({ timeout: 15000 });
    await expect(demo.locator('div[lang="ar"]:not([data-testid^="translate-"])').first()).toContainText("الاتصالات"); // still analysed, in the interface language
    await expect(demo.getByRole("button", { name: "إعادة المحاولة" })).toBeVisible();
    await expect(demo.locator("#assistant-text")).toHaveValue(SAMPLES.pt);
  } finally {
    if (prev) await db.appSetting.update({ where: { key }, data: { value: prev.value } }); else await db.appSetting.delete({ where: { key } }).catch(() => {});
  }
});

test("a text in a language the platform does not know (Georgian) says so, separately from errors, and lets the person choose", async ({ page }) => {
  const demo = await home(page);
  await demo.locator("#assistant-text").fill("ჩემი საჩივარი ორჯერ ჩამომაჭრეს თანხა და არავინ დამიბრუნა");
  await expect(demo.getByText(/لم نتعرّف على لغة النص/)).toBeVisible();
  await expect(demo.getByRole("combobox", { name: /تصحيح لغة/ })).toBeVisible();
  await expect(demo.getByRole("alert")).toHaveCount(0); // it is a hint, not a failure
});
