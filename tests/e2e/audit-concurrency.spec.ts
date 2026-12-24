import { test, expect, type Browser, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { welcomeSeen } from "./welcome-state";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());

async function login(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  return page;
}

async function registration(page: Page, sequence: number) {
  await page.goto("/register");
  await page.locator('input[name="fullName"]').fill("اختبار التدقيق المعزول");
  await page.locator('select[name="identityType"]').selectOption("PASSPORT");
  await page.locator('input[name="identityNumber"]').fill(`AUDIT2026${sequence}`);
  await page.locator('input[name="mobile"]').fill(`059441580${sequence}`);
  await page.locator('input[name="email"]').fill(`audit-visitor-${sequence}@example.test`);
  await page.locator('input[name="password"]').fill("Synthetic@2026");
  await page.locator('input[name="confirmPassword"]').fill("Synthetic@2026");
  await page.getByRole("checkbox").check();
}

test("concurrent registrations create each identity once and isolate sessions", async ({ browser }) => {
  const contexts = await Promise.all(Array.from({ length: 3 }, () => browser.newContext()));
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  await Promise.all(pages.map((page, index) => registration(page, index === 2 ? 2 : 1)));
  await Promise.all(pages.map((page) => page.getByRole("button", { name: "إنشاء الحساب", exact: true }).click()));
  await expect.poll(() => db.user.count({ where: { email: { startsWith: "audit-visitor-" } } })).toBe(2);
  await expect.poll(async () => (await Promise.all(contexts.map((context) => context.cookies()))).filter((cookies) => cookies.some((cookie) => cookie.name === "ensaf_session")).length).toBe(2);
  await expect.poll(() => pages.filter((page) => new URL(page.url()).pathname === "/register").length).toBe(1);
  await Promise.all(contexts.map((context) => context.close()));
});

test("separate visitors submit complaints together and produce distinct references and notices", async ({ browser }) => {
  const contexts = await Promise.all([browser.newContext({ storageState: welcomeSeen }), browser.newContext({ storageState: welcomeSeen })]);
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  await Promise.all(pages.map(async (page, index) => {
    await registration(page, 3 + index);
    await page.getByRole("button", { name: "إنشاء الحساب", exact: true }).click();
    await page.waitForURL(/\/beneficiary$/);
    await page.goto("/beneficiary/complaints/new");
    await page.getByRole("button", { name: "مقدم الخدمة" }).click();
    await page.getByRole("option", { name: /سحاب/ }).click();
    await page.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
    await page.getByRole("button", { name: "التالي" }).click();
    await page.locator('input[name="subject"]').fill(`شكوى تجريبية متزامنة رقم ${index + 1}`);
    await page.locator('textarea[name="description"]').fill("أُضيفت رسوم تجريبية إلى الفاتورة وجرى التواصل مع مقدم الخدمة بشأنها.");
    await page.locator('input[name="incidentDate"]').fill(new Date(Date.now() - 86400000).toISOString().slice(0, 10));
    await page.getByRole("button", { name: "التالي" }).click();
    await page.getByRole("button", { name: "التالي" }).click();
    await page.getByRole("checkbox").check();
  }));
  await Promise.all(pages.map((page) => page.getByRole("button", { name: "إرسال الشكوى" }).click()));
  await Promise.all(pages.map((page) => page.waitForURL(/\/complaints\/\d+\/submitted$/)));
  const cases = await db.complaint.findMany({ where: { subject: { startsWith: "شكوى تجريبية متزامنة رقم" } } });
  expect(cases).toHaveLength(2);
  expect(new Set(cases.map((item) => item.referenceNo)).size).toBe(2);
  expect(new Set(cases.map((item) => item.beneficiaryId)).size).toBe(2);
  const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@ensaf.test" } });
  const links = cases.map((item) => `/admin/complaints/${item.id}`);
  expect(await db.notification.count({ where: { userId: admin.id, link: { in: links } } })).toBe(2);
  await Promise.all(contexts.map((context) => context.close()));
});

test("the same demo role has independent sessions and cannot see shared reset controls", async ({ browser }) => {
  const [first, second] = await Promise.all([login(browser, "admin@ensaf.test"), login(browser, "admin@ensaf.test")]);
  await expect(first.getByRole("heading", { name: "لوحة المتابعة" })).toBeVisible();
  const resetSearch = /إعادة ضبط البيانات|Reset demo data/;
  await expect(first.getByRole("button", { name: resetSearch })).toHaveCount(0);
  const token = async (page: Page) => (await page.context().cookies()).find((cookie) => cookie.name === "ensaf_session")?.value;
  const other = await token(second);
  expect(other).toBeTruthy();
  expect(await token(first)).not.toBe(other);
  await first.context().clearCookies();
  const result = await second.request.get("/api/reports/complaints.csv");
  expect(result.status()).toBe(200);
  await Promise.all([first.context().close(), second.context().close()]);
});
