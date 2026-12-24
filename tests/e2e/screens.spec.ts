import { welcomeSeen } from "./welcome-state";
import { test, expect, type Browser, type Page } from "@playwright/test";
import path from "node:path";
import { mkdirSync } from "node:fs";

/*
 * TC-UI-02 — every main screen of every role renders with a heading and no error page.
 * The screenshots double as the figures of the user manual (docs/screenshots/manual).
 * Uses seeded complaints whose state is stable: 8 (pending implementation), 17 (committee),
 * 19 (awaiting clarification), 11 (implementation reported).
 */
const SHOTS = path.resolve(__dirname, "../../docs/screenshots/manual");
mkdirSync(SHOTS, { recursive: true });

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1440, height: 900 }, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel(/^\s*البريد الإلكتروني\s*\*?\s*$/).fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

async function capture(page: Page, url: string, name: string) {
  const res = await page.goto(url);
  expect(res!.status(), `${url} status`).toBe(200);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByText(/حدث خطأ غير متوقع|Application error|Unhandled Runtime Error/)).toHaveCount(0);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

test("TC-UI-02a public screens", async ({ page }) => {
  await capture(page, "/", "00-landing");
  await capture(page, "/login", "01-login");
  await capture(page, "/register", "02-register");
  await page.goto("/login/otp");
  await page.getByLabel(/رقم الجوال/).first().fill("0551000001");
  await page.getByRole("button", { name: /إرسال رمز/ }).click();
  await page.waitForURL(/\/login\/otp\/verify/);
  await expect(page.getByText(/رسالة نصية محاكاة|محاكاة/).first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS, "03-otp-verify.png"), fullPage: true });
  expect((await page.goto("/design-system"))?.status()).toBe(404);
});

test("TC-UI-02b beneficiary screens", async ({ browser }) => {
  const p = await signIn(browser, "mohammed@example.test");
  await capture(p, "/beneficiary", "10-beneficiary-home");
  await capture(p, "/beneficiary/complaints", "11-beneficiary-list");
  await capture(p, "/beneficiary/complaints/8", "12-beneficiary-journey");
  await capture(p, "/notifications", "13-notifications");
  await capture(p, "/profile", "14-profile");
});

test("TC-UI-02c admin screens", async ({ browser }) => {
  const p = await signIn(browser, "admin@ensaf.test");
  await capture(p, "/admin", "20-admin-dashboard");
  await capture(p, "/admin/complaints", "21-admin-complaints");
  await capture(p, "/admin/complaints/8", "22-admin-complaint");
  await capture(p, "/admin/workload", "23-admin-workload");
  await capture(p, "/admin/reports", "24-admin-reports");
  await capture(p, "/admin/users", "25-admin-users");
  await capture(p, "/admin/settings", "26-admin-settings");
  await capture(p, "/admin/audit", "27-admin-audit");
  await capture(p, "/admin/outbox", "28-admin-outbox");
  await p.goto("/print/decisions/8");
  await expect(p.getByText(/DEC-\d{4}-\d{4}/).first()).toBeVisible();
  await p.screenshot({ path: path.join(SHOTS, "29-print-decision.png"), fullPage: true });
});

test("TC-UI-02d researcher, department, provider and committee screens", async ({ browser }) => {
  const r = await signIn(browser, "reem.s@ensaf.test");
  await capture(r, "/researcher", "30-researcher-queue");
  await capture(r, "/researcher/complaints/19", "31-researcher-workspace");

  const d = await signIn(browser, "inspection@ensaf.test");
  await capture(d, "/department", "40-department-inbox");
  const firstReq = d.locator('a[href^="/department/requests/"]').first();
  if (await firstReq.count()) { await firstReq.click(); await d.waitForURL(/requests\/\d+/); await d.screenshot({ path: path.join(SHOTS, "41-department-request.png"), fullPage: true }); }

  const pr = await signIn(browser, "rep@noor-energy.test");
  await capture(pr, "/provider", "50-provider-home");
  await capture(pr, "/provider/requests", "51-provider-requests");
  await capture(pr, "/provider/decisions", "52-provider-decisions");
  await capture(pr, "/provider/decisions/8", "53-provider-decision");

  const c = await signIn(browser, "committee.chair@ensaf.test");
  await capture(c, "/committee", "60-committee-queue");
  await capture(c, "/committee/complaints/17", "61-committee-review");
  await capture(c, "/committee/decisions", "62-committee-decisions");
});
