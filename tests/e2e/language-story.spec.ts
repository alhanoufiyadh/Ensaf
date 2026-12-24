import { expect, test } from "@playwright/test";

// The homepage multilingual statement: large, borderless, moving only when motion is allowed, and calm otherwise.
const open = async (page: import("@playwright/test").Page) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  return page.getByTestId("multilingual-callout");
};

test("large type, no box, no pause icon; it cycles, and the accessibility menu stops it", async ({ page }) => {
  const s = await open(page);
  await s.scrollIntoViewIfNeeded();
  expect(await s.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe("0px");
  await expect(s.getByRole("heading", { level: 2 })).toContainText("لغتك ليست عائقًا.");
  const phrase = s.locator(".lang-phrase");
  expect(await phrase.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(38);
  const first = await phrase.textContent();
  await expect(phrase).not.toHaveText(first!, { timeout: 8000 }); // it moved on to another language
  await expect(s.getByRole("button")).toHaveCount(0); // no pause icon in the section itself
  // The control lives in the accessibility menu: "Stop motion and animations" freezes the section at once.
  await page.locator("summary[aria-label]").first().click();
  await page.getByRole("switch", { name: "إيقاف الحركة والرسوم المتحركة" }).click();
  await expect(s.locator(".lang-phrase")).toHaveCount(0);
  await expect(s.locator(".lang-still > span")).toHaveCount(16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("the band lists all 22 languages, each written in itself", async ({ page }) => {
  const s = await open(page);
  const items = s.locator(".lang-band-row").first().locator("li");
  await expect(items).toHaveCount(22);
  for (const n of ["日本語", "ไทย", "한국어", "Français", "اردو", "हिन्दी"]) await expect(items.filter({ hasText: n })).toHaveCount(1);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing moves: every language is shown at once and there is no pause button", async ({ page }) => {
    const s = await open(page);
    await expect(s.locator(".lang-still > span")).toHaveCount(16);
    await expect(s.locator(".lang-phrase")).toHaveCount(0);
    expect(await s.locator(".lang-glyph").first().evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
    expect(await s.locator(".lang-band-row").first().evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  });
});

test("dark mode and English: readable gradient text and the English sentence", async ({ page, context }) => {
  await context.addCookies([{ name: "ensaf_theme", value: "dark", url: "http://localhost:3100" }, { name: "ensaf_locale", value: "en", url: "http://localhost:3100" }]);
  const s = await open(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(s).toContainText("Your language is no barrier.");
  const ok = await s.locator(".lang-phrase").evaluate((e) => getComputedStyle(e).backgroundImage.includes("143, 216, 180")); // the dark-mode accent
  expect(ok).toBe(true);
});
