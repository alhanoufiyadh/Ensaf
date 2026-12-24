import { welcomeSeen } from "./welcome-state";
import { test, expect, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// Printable documents in both languages, the recipient of a beneficiary request, and the wording of future deadlines.
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1440, height: 900 }, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

test("the printable decision opens in Arabic and English and keeps the issued text as written", async ({ browser }) => {
  const admin = await signIn(browser, "admin@ensaf.test");
  const c = await db.complaint.findUniqueOrThrow({ where: { referenceNo: "ENS-2026-000001" }, include: { decision: true } });
  await admin.goto(`/print/decisions/${c.id}?lang=ar`);
  await expect(admin.getByRole("heading", { name: "قرار لجنة النظر في الشكاوى" })).toBeVisible();
  await expect(admin.getByText(c.decision!.decisionText)).toBeVisible();
  await admin.goto(`/print/decisions/${c.id}?lang=en`);
  await expect(admin.getByRole("heading", { name: "Complaints Review Committee decision" })).toBeVisible();
  await expect(admin.getByText("Decision number")).toBeVisible();
  await expect(admin.getByText(/reproduced exactly as issued/)).toBeVisible(); // the English copy says it is not a separate decision
  await expect(admin.getByText(c.decision!.decisionText)).toBeVisible(); // the official text is unchanged
  await expect(admin.getByRole("link", { name: "العربية" })).toBeVisible(); // language switch for the same document
});

test("the printable complaint summary opens in both languages and marks an approved translation", async ({ browser }) => {
  const admin = await signIn(browser, "admin@ensaf.test");
  const c = await db.complaint.findUniqueOrThrow({ where: { referenceNo: "ENS-2026-000001" } });
  await admin.goto(`/print/complaints/${c.id}?lang=en`);
  await expect(admin.getByRole("heading", { name: "Complaint summary" })).toBeVisible();
  await expect(admin.getByText("Incident date")).toBeVisible();
  await admin.goto(`/print/complaints/${c.id}?lang=ar`);
  await expect(admin.getByRole("heading", { name: "ملخص شكوى" })).toBeVisible();
  // A complaint whose text was translated shows the approved translation and the original, each labelled.
  await db.complaint.update({ where: { id: c.id }, data: { originalDescription: "Sahab Telecom이 같은 요금을 두 번 청구했습니다.", translationTarget: "ar", translatedAt: new Date() } });
  try {
    await admin.goto(`/print/complaints/${c.id}?lang=en`);
    await expect(admin.getByText("Approved translation")).toBeVisible();
    await expect(admin.getByText("Original text")).toBeVisible();
    await expect(admin.getByText("같은 요금을 두 번")).toBeVisible();
  } finally { await db.complaint.update({ where: { id: c.id }, data: { originalDescription: null, translationTarget: null, translatedAt: null } }); }
});

test("a request addressed to the beneficiary names the beneficiary instead of a dash", async ({ browser }) => {
  const admin = await signIn(browser, "admin@ensaf.test");
  const c = await db.complaint.findUniqueOrThrow({ where: { referenceNo: "ENS-2026-000001" }, include: { beneficiary: true } });
  const by = await db.user.findUniqueOrThrow({ where: { email: "fahad.q@ensaf.test" } });
  const r = await db.infoRequest.create({ data: { complaintId: c.id, requestedById: by.id, targetType: "BENEFICIARY", question: "يرجى إرفاق صورة من الفاتورة.", dueDate: new Date(Date.now() + 3 * 86400000), status: "OPEN" } });
  try {
    await admin.goto(`/admin/complaints/${c.id}`);
    await expect(admin.getByText(`إلى: ${c.beneficiary.fullName}`)).toBeVisible();
    await expect(admin.getByText("إلى: —")).toHaveCount(0);
  } finally { await db.infoRequest.delete({ where: { id: r.id } }); }
});
