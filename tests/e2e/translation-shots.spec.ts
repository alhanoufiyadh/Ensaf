import { expect, test, type Page } from "@playwright/test";

// Desktop screenshots of the translation features (run with SHOTS=1; real free-plan calls, fictional text).
test.skip(!process.env.SHOTS, "screenshots are produced on request");
const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";

for (const [lang, dark] of [["ar", false], ["en", true]] as const) {
  test(`desktop ${lang} ${dark ? "dark" : "light"}`, async ({ page }: { page: Page }) => {
    await page.goto("/");
    await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
    if (lang === "en") await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
    if (dark) await page.getByRole("button", { name: lang === "en" ? "Dark mode" : "الوضع الداكن" }).click();
    const demo = page.locator("#assistant");
    await demo.locator("#assistant-text").fill(KO);
    const panel = demo.getByTestId("translate-demo");
    await panel.getByRole("group", { name: lang === "en" ? "Translation language" : "لغة الترجمة" }).getByText(lang === "en" ? "العربية" : "English", { exact: true }).click();
    await panel.getByRole("button", { name: lang === "en" ? "Translate" : "ترجمة", exact: true }).click();
    await panel.getByRole("button", { name: lang === "en" ? "Agree & translate" : "موافق، ترجم" }).click();
    await expect(panel.getByRole("tab").first()).toBeVisible({ timeout: 40000 });
    await demo.screenshot({ path: `docs/screenshots/translation/desktop-${lang}-${dark ? "dark" : "light"}.png` });
  });
}
