import { expect, test, type Page } from "@playwright/test";

// Groq is the primary provider, Cloudflare the independent fallback. The local fake answers for both (see tests/mock-translation-service.mjs).
test.describe.configure({ mode: "serial" });
const MOCK = "http://127.0.0.1:3199";
const JA = "Sahab Telecom は12月15日に39 SARを二重に請求しました。返金をお願いします。";
const control = (body: object) => fetch(`${MOCK}/control`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.json()) as Promise<{ calls: { groq: number; cloudflare: number } }>;
const counts = () => fetch(`${MOCK}/calls`).then((r) => r.json()) as Promise<{ groq: number; cloudflare: number }>;
// A provider that just refused a request is paused for up to PROVIDER_PAUSE_CAP_S (1 s in tests); wait it out so a test never starts inside the previous test's pause.
test.beforeEach(async () => { await control({ groq: 200, cloudflare: 200, reset: true }); await new Promise((r) => setTimeout(r, 1300)); });
test.afterAll(async () => { await control({ groq: 200, cloudflare: 200, reset: true }); });

async function translate(page: Page, text = JA) {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  const panel = page.locator("#assistant").getByTestId("translate-demo");
  await page.locator("#assistant-text").fill(text);
  await panel.getByRole("group", { name: "翻訳先の言語" }).getByText("العربية", { exact: true }).click();
  await panel.getByRole("button", { name: "翻訳", exact: true }).click();
  const agree = panel.getByRole("button", { name: "同意して翻訳" });
  if (await agree.isVisible().catch(() => false)) await agree.click();
  return panel;
}

test("Groq answers first: one request, Cloudflare untouched", async ({ page }) => {
  const panel = await translate(page, JA + " Groq-first");
  await expect(panel.getByRole("tab", { name: "翻訳" })).toBeVisible({ timeout: 20000 });
  expect(await counts()).toEqual({ groq: 1, cloudflare: 0 });
});

test("Groq refuses: Cloudflare translates, and Groq is asked exactly once", async ({ page }) => {
  await control({ groq: 429 });
  const panel = await translate(page, JA + " groq-down");
  await expect(panel.getByRole("tab", { name: "翻訳" })).toBeVisible({ timeout: 20000 });
  expect(await counts()).toEqual({ groq: 1, cloudflare: 1 });
  await expect(panel.getByText(/予備のモデル/)).toBeVisible(); // the person is told a backup model was used
});

test("Cloudflare is down but Groq works: translation succeeds without asking Cloudflare", async ({ page }) => {
  await control({ cloudflare: 429 });
  const panel = await translate(page, JA + " cf-down");
  await expect(panel.getByRole("tab", { name: "翻訳" })).toBeVisible({ timeout: 20000 });
  expect(await counts()).toEqual({ groq: 1, cloudflare: 0 });
});

test("both providers fail: a clear message, the original text is kept, each provider asked once", async ({ page }) => {
  await control({ groq: 500, cloudflare: 500 });
  const panel = await translate(page, JA + " both-down");
  await expect(panel.getByRole("alert")).toContainText("現在、翻訳を完了できませんでした", { timeout: 20000 });
  expect(await counts()).toEqual({ groq: 1, cloudflare: 1 });
  await expect(page.locator("#assistant-text")).toHaveValue(JA + " both-down");
});
