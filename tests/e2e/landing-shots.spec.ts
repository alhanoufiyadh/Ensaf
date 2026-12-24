import { test, type Page } from "@playwright/test";
import { SAMPLES } from "../fixtures/complaints";

// Desktop screenshots for the final report (run with SHOTS=1; Thai labels come from the server cache or one free-plan call).
test.skip(!process.env.SHOTS, "screenshots are produced on request");
const shoot = (prefix: string) => async ({ page }: { page: Page }) => {
  for (const [lang, dark] of [["ar", false], ["en", true]] as const) {
    await page.goto("/");
    await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
    if (lang === "en") await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
    if (dark) await page.getByRole("button", { name: lang === "en" ? "Dark mode" : "الوضع الداكن" }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/screenshots/multilingual/${prefix}-hero-${lang}-${dark ? "dark" : "light"}.png` });
    const demo = page.locator("#assistant");
    await demo.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await demo.screenshot({ path: `docs/screenshots/multilingual/${prefix}-assistant-empty-${lang}-${dark ? "dark" : "light"}.png` });
    await demo.locator("#assistant-text").fill(SAMPLES.th);
    await demo.locator('div[lang="th"]:not([data-testid^="translate-"])').first().getByText(/โทรคมนาคม/).waitFor({ timeout: 60000 });
    await demo.screenshot({ path: `docs/screenshots/multilingual/${prefix}-assistant-thai-${lang}-${dark ? "dark" : "light"}.png` });
  }
};
test("desktop screenshots", shoot("desktop"));
