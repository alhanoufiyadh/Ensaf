import { test } from "@playwright/test";

// Hero and assistant screenshots for the final report (SHOTS=1; no service calls).
test.skip(!process.env.SHOTS, "screenshots are produced on request");
test("desktop hero and assistant", async ({ page }) => {
  for (const [lang, dark] of [["ar", false], ["en", true]] as const) {
    await page.goto("/");
    await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
    if (lang === "en") await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
    if (dark) await page.getByRole("button", { name: lang === "en" ? "Dark mode" : "الوضع الداكن" }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/screenshots/final-qa/desktop-hero-${lang}-${dark ? "dark" : "light"}.png` });
    const demo = page.locator("#assistant");
    await demo.scrollIntoViewIfNeeded();
    await demo.locator("#assistant-text").fill("خصموا مني مرتين قيمة الباقة الأساسية وكلمت خدمة العملاء ما ردوا علي وتضررت كثيراً");
    await page.waitForTimeout(300);
    await demo.screenshot({ path: `docs/screenshots/final-qa/desktop-assistant-${lang}-${dark ? "dark" : "light"}.png` });
  }
});
