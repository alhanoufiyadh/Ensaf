import { test, expect } from "@playwright/test";

// First visit: no stored flag, so the brand introduction plays once, then never again.
test.use({ storageState: { cookies: [], origins: [] } });

test("brand intro plays on every homepage opening, has no dialog, and does not block the page", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-intro", "play");
  await expect(page.locator(".brand-intro")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(html).toHaveAttribute("data-intro", "done", { timeout: 4000 });
  await expect(page.locator(".brand-intro")).toBeHidden();
  await expect(page.getByRole("link", { name: "تقديم شكوى" }).first()).toBeVisible();
  // It plays again on every refresh and in a new tab (no first-visit flag).
  await page.reload();
  await expect(html).toHaveAttribute("data-intro", "play");
  await expect(page.locator(".brand-intro")).toBeVisible();
  await expect(page.locator(".brand-intro-name")).toHaveText("إنصاف");
  const tab = await page.context().newPage();
  await tab.goto("/");
  await expect(tab.locator("html")).toHaveAttribute("data-intro", "play");
});

test("brand intro is skipped when the system asks for reduced motion", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro", "play");
  await expect(page.locator(".brand-intro")).toBeHidden();
  await ctx.close();
});
