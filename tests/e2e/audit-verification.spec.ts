import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());

async function login(page: Page, email: string, home: string) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => url.pathname === home);
}

test("notification drops its unread state while saving and restores it on network failure", async ({ page }) => {
  const owner = await db.user.findUniqueOrThrow({ where: { email: "amina@example.test" } });
  const item = await db.notification.create({
    data: { userId: owner.id, title: "إشعار تحقق تجريبي", body: "فحص تحديث حالة القراءة" },
  });
  await login(page, owner.email, "/beneficiary");
  await page.goto("/notifications");
  const button = page.getByRole("button", { name: /إشعار تحقق تجريبي/ });
  const unread = button.getByText("(غير مقروء)", { exact: true });
  await expect(unread).toBeAttached();
  let finish!: () => void;
  const response = new Promise<void>((resolve) => { finish = resolve; });
  const action = page.waitForRequest((request) => request.method() === "POST" && new URL(request.url()).pathname === "/notifications");
  await page.route("**/notifications", async (route) => {
    if (route.request().method() !== "POST") { await route.continue(); return; }
    await response;
    await route.abort();
  });
  await button.click();
  try {
    await action;
    await expect(unread).toHaveCount(0);
  } finally {
    finish();
  }
  await expect(unread).toBeAttached();
  expect((await db.notification.findUniqueOrThrow({ where: { id: item.id } })).isRead).toBe(false);
  await page.unroute("**/notifications");
  await button.click();
  await expect.poll(async () => (await db.notification.findUniqueOrThrow({ where: { id: item.id } })).isRead).toBe(true);
});

test("manager drill-down URL exports exactly the selected provider and rejects an invalid period", async ({ page }) => {
  await login(page, "admin@ensaf.test", "/admin");
  await page.goto("/admin/reports");
  const provider = page.getByRole("link", { name: /سحاب للاتصالات/ }).first();
  await provider.click();
  await expect(page).toHaveURL(/provider=\d+/);
  const url = new URL(page.url());
  const id = Number(url.searchParams.get("provider"));
  await page.reload();
  await page.getByText("تصدير", { exact: true }).first().click();
  const href = await page.getByRole("link", { name: /الشكاوى المصفّاة/ }).getAttribute("href");
  expect(href).toContain(`provider=${id}`);
  const csv = await page.request.get(href!);
  expect(csv.status()).toBe(200);
  const references = (await csv.text()).match(/ENS-\d{4}-\d{6}/g) ?? [];
  const expected = await db.complaint.findMany({ where: { providerId: id }, select: { referenceNo: true } });
  expect(references.sort()).toEqual(expected.map((item) => item.referenceNo).sort());
  expect((await page.request.get("/api/reports/complaints.csv?period=invalid")).status()).toBe(400);
});
