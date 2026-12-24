import { test, expect } from "@playwright/test";

const roles = [
  ["amina@example.test", "/beneficiary"],
  ["mohammed@example.test", "/beneficiary"],
  ["fahad.q@ensaf.test", "/researcher"],
  ["reem.s@ensaf.test", "/researcher"],
  ["committee.chair@ensaf.test", "/committee"],
  ["legal@ensaf.test", "/department"],
  ["rep@sahab-telecom.test", "/provider"],
  ["admin@ensaf.test", "/admin"],
] as const;

for (const [email, home] of roles) {
  test(`dashboard matrix for ${email}`, async ({ page, context, baseURL }, testInfo) => {
    await page.goto("/login");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("Ensaf@2026");
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await page.waitForURL((url) => url.pathname === home);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const locale of ["ar", "en"]) for (const theme of ["light", "dark"]) {
        const label = `${email} ${width} ${locale} ${theme}`;
        await context.addCookies([{ url: baseURL!, name: "ensaf_locale", value: locale }, { url: baseURL!, name: "ensaf_theme", value: theme }]);
        expect((await page.goto(home))?.status(), label).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.locator("main h1").first()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect.soft(overflow, label).toBeLessThanOrEqual(1);
        if (overflow > 1) await page.screenshot({ path: testInfo.outputPath(`overflow-${width}-${locale}-${theme}.png`), fullPage: true });
      }
    }
  });
}
