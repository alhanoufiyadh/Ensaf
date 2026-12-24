import { test, expect, devices, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import path from "node:path";

// Phase 2: after a normal restart of the public server, the data written in phase 1 is still there and is visible
// from separate browsers/devices, to the right roles, and invisible to the wrong ones. Reads the database file directly.
const db = new PrismaClient({ datasources: { db: { url: process.env.PUBLIC_DB } } });
test.afterAll(() => db.$disconnect());
const S = JSON.parse(readFileSync(path.resolve(__dirname, "state.json"), "utf8")) as { email: string; password: string; id: number; ref: string; userId: number };
const ORIGIN = process.env.PUBLIC_URL!;
const seen = { cookies: [], origins: [{ origin: ORIGIN, localStorage: [{ name: "ensaf.intro.seen", value: "1" }] }] };

async function login(browser: Browser, email: string, password: string, mobile = false) {
  const ctx = await browser.newContext({ storageState: seen, locale: "ar-SA", ...(mobile ? devices["Pixel 7"] : { viewport: { width: 1440, height: 900 } }) });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

test("PERSIST-02 after a server restart the new visitor, complaint and decision are still there, on another browser and a phone", async ({ browser }) => {
  const c = await db.complaint.findUniqueOrThrow({ where: { id: S.id }, include: { decision: true, attachments: true, implementationReports: true, votes: true } });
  expect(c.referenceNo).toBe(S.ref);
  expect(c.status).toBe("CLOSED");
  expect(c.decision?.decisionNo).toMatch(/^DEC-/);
  expect(c.votes.length).toBe(3);
  expect(c.attachments.length).toBeGreaterThanOrEqual(3);
  expect(c.implementationReports.some((r) => r.status === "VERIFIED")).toBe(true);

  // the visitor signs in again (a brand-new browser, no earlier cookies) and sees the same complaint after refresh
  const desktop = await login(browser, S.email, S.password);
  await desktop.goto(`/beneficiary/complaints/${S.id}`);
  await expect(desktop.getByText(S.ref).first()).toBeVisible();
  await expect(desktop.getByText(c.decision!.decisionNo, { exact: true })).toBeVisible();
  await desktop.reload();
  await expect(desktop.getByText(S.ref).first()).toBeVisible();
  await desktop.goto("/beneficiary/complaints");
  await expect(desktop.getByText(S.ref).first()).toBeVisible();
  // the owner downloads the evidence file
  const att = c.attachments.find((a) => a.context === "COMPLAINT")!;
  const ok = await desktop.request.get(`/api/files/${att.id}`);
  expect(ok.status()).toBe(200);

  // a different device (phone) with its own session
  const phone = await login(browser, S.email, S.password, true);
  await phone.goto(`/beneficiary/complaints/${S.id}`);
  await expect(phone.getByText(S.ref).first()).toBeVisible();

  // staff see it too: the manager lists it
  const admin = await login(browser, "admin@ensaf.test", "Ensaf@2026");
  await admin.goto(`/admin/complaints?tab=all&q=${S.ref}`);
  await expect(admin.getByText(S.ref).first()).toBeVisible();
  await admin.goto(`/admin/complaints/${S.id}`);
  await expect(admin.getByText(c.decision!.decisionNo).first()).toBeVisible();
  await expect(admin.getByText("زائر اختبار الحفظ").first()).toBeVisible();
});

test("PERSIST-03 other beneficiaries and unrelated staff cannot see it", async ({ browser }) => {
  const att = await db.attachment.findFirstOrThrow({ where: { complaintId: S.id, context: "COMPLAINT" } });
  const other = await login(browser, "amina@example.test", "Ensaf@2026");
  const res = await other.goto(`/beneficiary/complaints/${S.id}`);
  expect([403, 404]).toContain(res!.status());
  await other.goto("/beneficiary/complaints");
  await expect(other.getByText(S.ref)).toHaveCount(0);
  expect([401, 403, 404]).toContain((await other.request.get(`/api/files/${att.id}`)).status());
  const unrelated = await login(browser, "reem.s@ensaf.test", "Ensaf@2026");
  const r2 = await unrelated.goto(`/researcher/complaints/${S.id}`);
  expect([403, 404]).toContain(r2!.status());
  const provOther = await login(browser, "rep@noor-energy.test", "Ensaf@2026");
  const r3 = await provOther.goto(`/provider/decisions/${S.id}`);
  expect([403, 404]).toContain(r3!.status());
});

test("PERSIST-04 demo sign-in and role switching never reset or reseed the data", async ({ browser }) => {
  const before = { users: await db.user.count(), complaints: await db.complaint.count(), votes: await db.committeeVote.count(), audit: await db.auditLog.count() };
  const ctx = await browser.newContext({ storageState: seen, locale: "ar-SA", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: /مدير الشكاوى/ }).click();
  await page.waitForURL(/\/admin/);
  await page.getByRole("button", { name: /مدير الشكاوى/ }).first().click(); // the user menu
  await page.getByRole("menuitem", { name: "تبديل الدور التجريبي" }).click();
  await page.getByRole("menuitemradio", { name: /باحث/ }).first().click();
  await page.waitForURL(/\/researcher/);
  const after = { users: await db.user.count(), complaints: await db.complaint.count(), votes: await db.committeeVote.count() };
  expect(after).toEqual({ users: before.users, complaints: before.complaints, votes: before.votes });
  expect((await db.auditLog.count()) - before.audit).toBeLessThanOrEqual(4); // only login / switch entries were added
  expect(await db.complaint.count({ where: { id: S.id, referenceNo: S.ref } })).toBe(1);
  expect(await db.user.count({ where: { id: S.userId } })).toBe(1);
});
