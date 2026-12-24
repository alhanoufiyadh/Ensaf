import { test, expect, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());

/* TC-SEC-01..06 — negative access checks through the real server. */
async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

test("TC-SEC-01 anonymous users are sent to login with a return path", async ({ page }) => {
  await page.goto("/admin/complaints");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fcomplaints/);
});

test("TC-SEC-02 a beneficiary cannot open admin, researcher or committee areas", async ({ browser }) => {
  const p = await signIn(browser, "mohammed@example.test");
  for (const url of ["/admin", "/researcher", "/committee", "/provider", "/department"]) {
    await p.goto(url);
    await expect(p).toHaveURL(/\/forbidden/);
  }
});

test("TC-SEC-03 a beneficiary cannot open another beneficiary's complaint or file", async ({ browser }) => {
  const p = await signIn(browser, "mohammed@example.test");
  const me = await db.user.findUniqueOrThrow({ where: { email: "mohammed@example.test" } });
  const own = await db.complaint.findFirstOrThrow({ where: { beneficiaryId: me.id } });
  const other = await db.complaint.findFirstOrThrow({ where: { beneficiaryId: { not: me.id } }, include: { attachments: true } });
  expect((await p.goto(`/beneficiary/complaints/${own.id}`))!.status()).toBe(200);
  expect((await p.goto(`/beneficiary/complaints/${other.id}`))!.status()).toBe(404);
  const foreignFile = await db.attachment.findFirstOrThrow({ where: { complaint: { beneficiaryId: { not: me.id } } } });
  expect((await p.request.get(`/api/files/${foreignFile.id}`)).status()).toBe(404);
});

test("TC-SEC-04 a provider rep cannot open another provider's request or decision", async ({ browser }) => {
  const p = await signIn(browser, "rep@madar-mobile.test");
  const sahab = await db.serviceProvider.findFirstOrThrow({ where: { nameAr: { contains: "سحاب" } } });
  const req = await db.infoRequest.findFirstOrThrow({ where: { providerId: sahab.id } });
  expect((await p.goto(`/provider/requests/${req.id}`))!.status()).toBe(404);
  const dec = await db.complaint.findFirst({ where: { providerId: sahab.id, status: "PENDING_IMPLEMENTATION" } });
  if (dec) expect((await p.goto(`/provider/decisions/${dec.id}`))!.status()).toBe(404);
});

test("TC-SEC-05 wrong password shows a generic message and no account hint", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill("admin@ensaf.test");
  await page.locator('input[name="password"]').fill("Wrong-pass1");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByRole("alert").first()).toContainText(/غير صحيحة/);
  await expect(page).toHaveURL(/\/login/);
});

test("TC-SEC-06 CSV export is admin-only", async ({ browser, request }) => {
  expect((await request.get("/api/reports/complaints.csv")).status()).toBe(403);
  const p = await signIn(browser, "fahad.q@ensaf.test");
  expect((await p.request.get("/api/reports/complaints.csv")).status()).toBe(403);
});

test("TC-SEC-07 one-time-code login works end to end (second login method)", async ({ page }) => {
  await page.goto("/login/otp");
  await page.getByLabel(/رقم الجوال/).first().fill("0551000002");
  await page.getByRole("button", { name: /إرسال رمز/ }).click();
  await page.waitForURL(/\/login\/otp\/verify/);
  const code = (await page.locator("span.ltr.num").filter({ hasText: /^\d{6}$/ }).first().textContent())!.trim();
  expect(code).toMatch(/^\d{6}$/);
  // a wrong code first: generic error, stays on the page
  await page.locator('input[name="code"]').fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "تحقق وادخل" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login\/otp\/verify/);
  // the right code signs in and lands on the beneficiary home (regression test for D-05: no blank page)
  await page.locator('input[name="code"]').fill(code);
  await page.getByRole("button", { name: "تحقق وادخل" }).click();
  await page.waitForURL(/\/beneficiary$/);
  await expect(page.locator("h1").first()).toBeVisible();
});

test("TC-SEC-08 five wrong passwords lock the account for 15 minutes", async ({ page }) => {
  const email = "haya.m@example.test"; // not used by any other test
  await page.goto("/login");
  for (let i = 0; i < 5; i++) {
    await page.getByLabel(/^\s*البريد الإلكتروني\s*\*?\s*$/).fill(email);
    await page.locator('input[name="password"]').fill(`Wrong-pass${i}`);
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
  }
  // even the correct password is now refused, with a hint to use the one-time code
  await page.getByLabel(/^\s*البريد الإلكتروني\s*\*?\s*$/).fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByText(/الحساب مقفل مؤقتاً/)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  expect(u.lockedUntil!.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
});

test("TC-SEC-09 a deactivated account cannot sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel(/^\s*البريد الإلكتروني\s*\*?\s*$/).fill("sultan.m@ensaf.test"); // seeded as inactive
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByText(/هذا الحساب موقوف/)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
