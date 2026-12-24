import { expect, test } from "@playwright/test";

test("mobile: the multilingual statement is large, readable, borderless, and leads to the assistant without overflow", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const callout = page.getByTestId("multilingual-callout");
  await expect(callout).toBeVisible();
  await expect(callout).toContainText("لغتك ليست عائقًا.");
  await expect(callout).toContainText("Write in your own language and translate your complaint into Arabic or English.");
  expect(await callout.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe("0px"); // no box
  await callout.getByRole("link", { name: "جرّب المساعد" }).click();
  await expect(page.locator("#assistant-title")).toBeInViewport({ timeout: 8000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.getByRole("button", { name: "نموذج بالعامية" })).toHaveCount(0);
});
