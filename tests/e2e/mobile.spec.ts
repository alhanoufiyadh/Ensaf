import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { mkdirSync } from "node:fs";

/* TC-UI-01 — key screens on a phone viewport: no horizontal overflow; screenshots for the manual. */
const SHOTS = path.resolve(__dirname, "../../docs/screenshots/mobile");
mkdirSync(SHOTS, { recursive: true });

async function noOverflow(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "page should not scroll horizontally").toBeLessThanOrEqual(1);
}
async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test("TC-UI-01a public pages on mobile", async ({ page }) => {
  for (const [url, name] of [["/", "01-landing"], ["/login", "02-login"], ["/login/otp", "03-otp"], ["/register", "04-register"]] as const) {
    await page.goto(url);
    await noOverflow(page);
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
  }
});

test("TC-UI-01b beneficiary on mobile", async ({ page }) => {
  await signIn(page, "mohammed@example.test");
  await noOverflow(page);
  await page.screenshot({ path: path.join(SHOTS, "10-beneficiary-home.png"), fullPage: true });
  await page.getByRole("button", { name: "فتح القائمة" }).click();
  await expect(page.getByRole("dialog", { name: "القائمة" })).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS, "11-menu.png") });
  await page.goto("/beneficiary/complaints/new");
  await noOverflow(page);
  await page.screenshot({ path: path.join(SHOTS, "12-wizard.png"), fullPage: true });
  await page.goto("/beneficiary/complaints");
  await page.locator("tbody a").first().click();
  await page.waitForURL(/complaints\/\d+$/);
  await page.screenshot({ path: path.join(SHOTS, "13-complaint.png"), fullPage: true });
});

test("TC-UI-01c staff screens on mobile", async ({ page }) => {
  await signIn(page, "admin@ensaf.test");
  await noOverflow(page);
  await page.screenshot({ path: path.join(SHOTS, "20-admin-dashboard.png"), fullPage: true });
});
