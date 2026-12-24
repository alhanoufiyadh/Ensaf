import { welcomeSeen } from "./welcome-state";
import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

/*
 * Multilingual consistency audit of the beneficiary journey, with the site in English: homepage, sign-in, registration, the
 * wizard, the submitted page, the list, the complaint page, notifications and profile. Every visible piece of text that
 * contains Arabic letters is collected, then anything that is not the person's own data, a language name written in itself,
 * or an explicit Arabic-language element is a finding. Also: switching language in the middle of the wizard keeps everything typed.
 */
test.use({ storageState: welcomeSeen, locale: "en-US" });
const fixture = (f: string) => path.resolve(__dirname, "../fixtures", f);

/** Leaf text that contains Arabic letters, outside user data (complaint text, names, references) and outside elements marked as Arabic. */
async function arabicLeaks(page: Page, allow: RegExp[] = []) {
  const found = await page.evaluate(() => {
    const out: string[] = [];
    const skip = "[lang='ar'],[lang='ur'],[lang='fa'],[data-user-content],textarea,input,select option,bdi,script,style,[data-testid='translate-form'] fieldset,[data-testid='translate-demo'] fieldset,[data-i18n-allow]";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent ?? "").trim();
      if (!t || !/[\u0600-\u06FF]/.test(t)) continue;
      const el = n.parentElement!;
      if (el.closest(skip)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      out.push(t.slice(0, 90));
    }
    return out;
  });
  return found.filter((t) => !allow.some((a) => a.test(t)));
}

test("homepage, sign-in and registration in English contain no stray Arabic", async ({ page }) => {
  await page.context().addCookies([{ name: "ensaf_locale", value: "en", url: "http://localhost:3100" }]);
  const report: Record<string, string[]> = {};
  for (const url of ["/", "/login", "/register", "/privacy"]) {
    await page.goto(url);
    await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
    report[url] = await arabicLeaks(page);
  }
  expect(report).toEqual({ "/": [], "/login": [], "/register": [], "/privacy": [] });
});

test("beneficiary journey in English: wizard, submission, tracking", async ({ page }) => {
  await page.context().addCookies([{ name: "ensaf_locale", value: "en", url: "http://localhost:3100" }]);
  const report: Record<string, string[]> = {};
  await page.goto("/login");
  await page.getByLabel(/Email/i).fill("mohammed@example.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: /Sign in/i }).first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  report["home"] = await arabicLeaks(page);
  await page.goto("/beneficiary/complaints/new");
  await page.getByRole("button", { name: "Next" }).click(); // empty step: the validation messages must be English too
  await expect(page.getByRole("alert").first()).toBeVisible();
  report["validation"] = await arabicLeaks(page);
  await page.getByRole("button", { name: "Service provider" }).click();
  await page.getByRole("listbox").getByRole("option").first().click();
  await page.getByRole("radio", { name: /Billing and charges/ }).check();
  await page.getByRole("button", { name: "Next" }).click();
  report["wizard-2"] = await arabicLeaks(page);
  await page.getByLabel(/Complaint title/).fill("Duplicate monthly charge");
  await page.locator("#cw-description").fill("My monthly plan fee of 39 SAR was charged twice on 15 December. I called customer service twice and nobody refunded the amount.");
  await page.getByLabel(/Incident date/).fill(new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10));
  await page.getByLabel(/Provider report number/).fill("SR-778812");
  // Switch the site language in the middle of the wizard: nothing typed may be lost and the step must not reset.
  await page.getByRole("button", { name: /Switch to Arabic/ }).click();
  await expect(page.getByRole("button", { name: /التبديل إلى الإنجليزية/ })).toBeVisible();
  await expect(page.getByLabel(/عنوان الشكوى/)).toHaveValue("Duplicate monthly charge");
  await expect(page.locator("#cw-description")).toHaveValue(/charged twice on 15 December/);
  await expect(page.getByLabel(/رقم البلاغ لدى مقدم الخدمة/)).toHaveValue("SR-778812");
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  await expect(page.getByLabel(/Complaint title/)).toHaveValue("Duplicate monthly charge");
  await page.getByRole("button", { name: "Next" }).click();
  report["wizard-3"] = await arabicLeaks(page);
  await page.locator('input[type="file"]').setInputFiles(fixture("invoice.pdf"));
  await page.getByRole("button", { name: "Next" }).click();
  report["wizard-review"] = await arabicLeaks(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Submit complaint/ }).last().click();
  await page.waitForURL(/\/beneficiary\/complaints\/\d+\/submitted/);
  report["submitted"] = await arabicLeaks(page);
  const id = page.url().match(/complaints\/(\d+)/)![1];
  for (const [name, url] of [["detail", `/beneficiary/complaints/${id}`], ["list", "/beneficiary/complaints"], ["notifications", "/beneficiary/notifications"], ["profile", "/beneficiary/profile"]] as const) {
    await page.goto(url); report[name] = await arabicLeaks(page);
  }
  for (const [name, leaks] of Object.entries(report)) expect(leaks, `Arabic text left on the English page: ${name}`).toEqual([]);
});
