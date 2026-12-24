import { expect, test, type Page } from "@playwright/test";

// The translation panel is shown in ONE language, the language of the complaint (or the site language), never a mixture.
// The language the text is translated INTO is separate, and the complaint's own text is never changed. Provider calls are mocked.
test.describe.configure({ mode: "serial" });
const MOCK = "http://127.0.0.1:3199/control";
type S = { text: string; group: string; button: string; agree: string; copy: string; copied: string; machine: string; tabs: [string, string]; readOnly: string; hide: string };
const SAMPLES: Record<string, S> = {
  ja: { text: "Sahab Telecom は12月15日に39 SARを二重に請求しました。返金をお願いします。", group: "翻訳先の言語", button: "翻訳", agree: "同意して翻訳", copy: "翻訳をコピー", copied: "コピーしました", machine: "機械翻訳です", tabs: ["原文", "翻訳"], readOnly: "読み取り専用", hide: "翻訳を非表示" },
  ko: { text: "Sahab Telecom은 12월 15일에 39 SAR을 이중으로 청구했습니다. 환불해 주세요.", group: "번역 언어", button: "번역", agree: "동의하고 번역", copy: "번역 복사", copied: "복사됨", machine: "기계 번역입니다", tabs: ["원문", "번역"], readOnly: "읽기 전용", hide: "번역 숨기기" },
  fr: { text: "Sahab Telecom a facturé deux fois 39 SAR le 15 décembre. Merci de me rembourser le montant.", group: "Langue de traduction", button: "Traduire", agree: "Accepter et traduire", copy: "Copier la traduction", copied: "Copié", machine: "Traduction automatique", tabs: ["Original", "Traduction"], readOnly: "lecture seule", hide: "Masquer la traduction" },
};

async function openPanel(page: Page, text: string) {
  await page.goto("/");
  await page.addStyleTag({ content: ".brand-intro{display:none!important}" });
  await page.locator("#assistant-text").fill(text);
  return page.locator("#assistant").getByTestId("translate-demo");
}
async function translateTo(panel: ReturnType<Page["locator"]>, S: S, target: "English" | "العربية") {
  await panel.getByRole("group", { name: S.group }).getByText(target, { exact: true }).click();
  await panel.getByRole("button", { name: S.button, exact: true }).click();
  const agree = panel.getByRole("button", { name: S.agree });
  if (await agree.isVisible().catch(() => false)) await agree.click();
}

for (const [code, S] of Object.entries(SAMPLES)) {
  test(`${code}: every element of the panel is in ${code}, from the controls to the copy button, status and hide`, async ({ page }) => {
    const panel = await openPanel(page, S.text);
    await expect(panel).toHaveAttribute("lang", code);
    await translateTo(panel, S, "English");
    await expect(panel.getByRole("tab", { name: S.tabs[1] })).toBeVisible({ timeout: 20000 });
    await expect(panel.getByText(S.machine)).toBeVisible();
    const copy = panel.getByTestId("copy-translation");
    await expect(copy).toHaveText(S.copy);
    await copy.click();
    await expect(copy).toHaveText(S.copied);
    // No Arabic anywhere in the panel's own wording (the target selector writes "العربية" in itself, on purpose)
    const stray = await panel.evaluate((root) => [...root.querySelectorAll("*")].filter((el) => el.children.length === 0 && /[\u0600-\u06FF]/.test(el.textContent ?? "") && !el.closest("fieldset") && !el.closest("textarea") && !el.closest("[lang='ar']")).map((el) => el.textContent));
    expect(stray).toEqual([]);
    await panel.getByRole("tab", { name: S.tabs[0] }).click();
    await expect(panel.getByText(S.readOnly)).toBeVisible();
    await panel.getByRole("button", { name: S.hide }).click();
    await expect(panel.getByRole("tab", { name: S.tabs[1] })).toHaveCount(0);
  });
}

test("the translation target is separate from the panel language: Japanese panel, Arabic translation, original untouched", async ({ page }) => {
  const S = SAMPLES.ja;
  const panel = await openPanel(page, S.text);
  await translateTo(panel, S, "العربية");
  const area = panel.getByRole("textbox", { name: "翻訳(編集可能)" });
  await expect(area).toBeVisible({ timeout: 20000 });
  await expect(area).toHaveAttribute("lang", "ar");
  await expect(area).toHaveAttribute("dir", "rtl");
  expect(await area.inputValue()).toMatch(/[\u0600-\u06FF]/);
  await expect(page.locator("#assistant-text")).toHaveValue(S.text);
});

test("a failed translation is reported in Japanese", async ({ page }) => {
  const S = SAMPLES.ja;
  await fetch(MOCK, { method: "POST", body: JSON.stringify({ groq: 500, cloudflare: 500 }) });
  try {
    const panel = await openPanel(page, S.text + " err");
    await translateTo(panel, S, "English");
    await expect(panel.getByRole("alert")).toContainText("現在、翻訳を完了できませんでした", { timeout: 20000 });
  } finally { await fetch(MOCK, { method: "POST", body: JSON.stringify({ groq: 200, cloudflare: 200, reset: true }) }); }
});

test("a language without a written dictionary keeps the site language until generated text is ready, and nothing breaks", async ({ page }) => {
  // Thai: the mock only simulates complaint translation, so the labels cannot be generated and the panel stays in the site language.
  const panel = await openPanel(page, "บริษัท Sahab Telecom เรียกเก็บค่าบริการซ้ำสองครั้งเป็นเงิน 39 SAR เมื่อวันที่ 15 ธันวาคม");
  await expect(panel.getByRole("button", { name: "ترجمة", exact: true })).toBeVisible();
  await expect(panel).toHaveAttribute("lang", "ar");
});
