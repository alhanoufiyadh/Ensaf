import { welcomeSeen } from "./welcome-state";
import { test, expect } from "@playwright/test";

test("motion and expansion remain accessible with Chromium or WebKit", async ({ page, browserName }, testInfo) => {
  test.setTimeout(75000);
  for (const width of [375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#sectors");
    const orbit = page.locator(".sector-orbit");
    const items = orbit.locator(".sector-orbit-item");
    await expect(items).toHaveCount(6);
    const centerPoint = () => page.locator("#sector-title").evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { x: Math.round(rect.left), y: Math.round(rect.top + window.scrollY) };
    });
    const center = await centerPoint();
    const coordinates = () => items.evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).style.transform));
    // The sectors orbit at every width.
    const before = await coordinates();
    await expect.poll(coordinates).not.toEqual(before);
    expect(await centerPoint()).toEqual(center);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    for (const button of await items.getByRole("button").all()) {
      const rect = await button.boundingBox();
      expect(rect).not.toBeNull();
      if (rect) { expect(rect.x).toBeGreaterThanOrEqual(-1); expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1); }
    }
  }
  await page.setViewportSize({ width: 390, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sectors = page.locator(".sector-trigger");
  // Each sector expands an inline card with a complaint link; Escape closes it and returns focus (motion off here).
  for (const sector of await sectors.all()) {
    await sector.click();
    await expect(sector).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".sector-orbit-item[data-open=true]").getByRole("link", { name: "تقديم شكوى" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sector).toHaveAttribute("aria-expanded", "false");
    await expect(sector).toBeFocused();
  }
  await page.screenshot({ path: testInfo.outputPath(`${browserName}-mobile.png`), fullPage: true });
});

test("records refined landing and authentication interactions", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: testInfo.outputDir, size: { width: 1280, height: 800 } }, storageState: welcomeSeen });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("link", { name: "القطاعات", exact: true }).click();
  await expect(page.getByRole("link", { name: "القطاعات", exact: true })).toHaveAttribute("aria-current", "location");
  await page.waitForTimeout(2800); // Visible movement in the recording.
  // Motion is now controlled from the accessibility panel (the landing-page pause button was removed).
  await page.locator('summary[aria-label="أدوات إمكانية الوصول"]').click();
  await page.getByRole("switch", { name: "إيقاف الحركة والرسوم المتحركة" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "true");
  await page.keyboard.press("Escape");
  const sector = page.getByRole("button", { name: "المياه", exact: true });
  await sector.click();
  await expect(sector).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(950);
  await page.keyboard.press("Escape");
  await expect(sector).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("link", { name: "الأسئلة الشائعة", exact: true }).click();
  await expect(page.getByRole("link", { name: "الأسئلة الشائعة", exact: true })).toHaveAttribute("aria-current", "location");
  const questions = page.locator(".faq-question");
  await questions.nth(0).click();
  await expect(questions.nth(0)).toHaveAttribute("aria-expanded", "true");
  await questions.nth(1).click();
  await expect(questions.nth(0)).toHaveAttribute("aria-expanded", "false");
  await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(600);
  await page.getByRole("link", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
  // The decorative side panel is a plain aria-hidden <div> (not an <aside> landmark).
  const panel = await page.locator("[data-auth-panel]").boundingBox();
  expect(panel?.width ?? 0).toBeCloseTo(320, -1);
  await page.screenshot({ path: testInfo.outputPath("auth-desktop.png") });
  await page.waitForTimeout(800);
  await context.close();
});

test("accessibility settings persist and work with English and dark mode", async ({ page }) => {
  await page.goto("/");
  await page.locator('summary[aria-label="أدوات إمكانية الوصول"]').click();
  await page.getByRole("switch", { name: "إيقاف الحركة والرسوم المتحركة" }).click();
  await page.getByRole("button", { name: "تكبير الخط" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "true");
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator('summary[aria-label="Accessibility tools"]').click();
  await page.getByRole("button", { name: "Reset accessibility tools" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "false");
});
