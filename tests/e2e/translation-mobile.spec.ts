import { expect, test } from "@playwright/test";

// Mobile layout checks for the translation controls (the mobile project runs files whose name ends in mobile.spec).
const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";
const overflow = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [lang, dark] of [["ar", false], ["en", true]] as const) {
  test(`homepage translation panel on a phone (${lang}, ${dark ? "dark" : "light"}): no overflow, comfortable targets, analysis in the complaint language`, async ({ page }) => {
    await page.goto("/");
    await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
    if (lang === "en") await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
    if (dark) await page.getByRole("button", { name: lang === "en" ? "Dark mode" : "الوضع الداكن" }).click();
    const demo = page.locator("#assistant");
    await demo.scrollIntoViewIfNeeded();
    await demo.locator("#assistant-text").fill(KO);
    const panel = demo.getByTestId("translate-demo");
    const group = panel.getByRole("group", { name: "번역 언어" });
    await group.getByText("English", { exact: true }).click();
    await panel.getByRole("button", { name: "번역", exact: true }).click();
    await expect(panel.getByRole("group", { name: "번역 및 개인정보" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await panel.getByRole("button", { name: "동의하고 번역" }).click();
    await expect(panel.getByRole("tab").first()).toBeVisible({ timeout: 40000 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    for (const control of [group.locator("label").first(), group.locator("label").last(), panel.getByRole("tab").first(), panel.getByLabel("원문 언어 수정")]) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(31);
    }
    await expect(demo.locator('div[lang="ko"]:not([data-testid^="translate-"])').first()).toContainText("요금 및 청구");
    await demo.screenshot({ path: `docs/screenshots/translation/mobile-${lang}-${dark ? "dark" : "light"}.png` });
  });
}
