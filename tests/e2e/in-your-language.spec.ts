import { welcomeSeen } from "./welcome-state";
import { test, expect, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// "In your language": status, next action and guidance for a beneficiary whose complaint is not in Arabic or English.
// Status text is predefined (no provider call). The explanation of an official request is on demand and uses the mocked providers.
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
const MOCK = "http://127.0.0.1:3199";
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });

async function setup(lang: string, status: string, question?: string) {
  const c = await db.complaint.findUniqueOrThrow({ where: { referenceNo: "ENS-2026-000001" }, include: { beneficiary: true } });
  const before = { originalLanguage: c.originalLanguage, status: c.status };
  await db.complaint.update({ where: { id: c.id }, data: { originalLanguage: lang, status } });
  const by = await db.user.findUniqueOrThrow({ where: { email: "fahad.q@ensaf.test" } });
  const r = question ? await db.infoRequest.create({ data: { complaintId: c.id, requestedById: by.id, targetType: "BENEFICIARY", question, dueDate: new Date(Date.now() + 3 * 86400000), status: "OPEN" } }) : null;
  return { c, r, undo: async () => { if (r) await db.infoRequest.delete({ where: { id: r.id } }); await db.complaint.update({ where: { id: c.id }, data: before }); } };
}
async function signInAs(browser: Browser, email: string) {
  const ctx = await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1280, height: 900 }, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

test("Japanese complaint: status, next action and guidance are in Japanese, the official page stays as it is, and no provider is called", async ({ browser, request }) => {
  await request.post(`${MOCK}/control`, { data: { reset: true, groq: 200, cloudflare: 200 } });
  const s = await setup("ja", "AWAITING_CLARIFICATION");
  try {
    const page = await signInAs(browser, s.c.beneficiary.email);
    await page.goto(`/beneficiary/complaints/${s.c.id}`);
    const card = page.getByTestId("in-your-language");
    await expect(card).toHaveAttribute("lang", "ja");
    await expect(card.getByRole("heading", { name: "あなたの言語で" })).toBeVisible();
    await expect(page.getByTestId("guidance-status")).toHaveText("追加情報が必要");
    await expect(page.getByTestId("guidance-next")).toHaveText("下の依頼に期限までに回答してください。");
    await expect(card.getByText("正式な文面はいつでもこのページで確認でき")).toBeVisible();
    await expect(page.getByText("بيانات الشكوى")).toBeVisible(); // the official page around the card is unchanged
    expect(((await (await request.get(`${MOCK}/calls`)).json()) as { groq: number; cloudflare: number })).toEqual({ groq: 0, cloudflare: 0 });
  } finally { await s.undo(); }
});

test("the beneficiary can change the guidance language, and it follows the choice", async ({ browser }) => {
  const s = await setup("ko", "DECISION_ISSUED");
  try {
    const page = await signInAs(browser, s.c.beneficiary.email);
    await page.goto(`/beneficiary/complaints/${s.c.id}`);
    await expect(page.getByTestId("guidance-status")).toHaveText("결정 발표");
    await page.getByTestId("guidance-lang").selectOption("fr");
    await expect(page.getByTestId("in-your-language")).toHaveAttribute("lang", "fr");
    await expect(page.getByTestId("guidance-status")).toHaveText("Décision rendue");
    await expect(page.getByTestId("guidance-next")).toContainText("L’original arabe est le texte officiel");
    await page.getByTestId("guidance-lang").selectOption("ko"); // reset for the shared browser storage
  } finally { await s.undo(); }
});

test("Arabic and English complaints do not show the card", async ({ browser }) => {
  for (const lang of ["ar", "en"]) {
    const s = await setup(lang, "SUBMITTED");
    try {
      const page = await signInAs(browser, s.c.beneficiary.email);
      await page.goto(`/beneficiary/complaints/${s.c.id}`);
      await expect(page.getByTestId("in-your-language")).toHaveCount(0);
    } finally { await s.undo(); }
  }
});

test("an official request stays visible; its explanation is on demand, labelled, and sends no name or phone number", async ({ browser, request }) => {
  await request.post(`${MOCK}/control`, { data: { reset: true, groq: 200, cloudflare: 200 } });
  const c0 = await db.complaint.findUniqueOrThrow({ where: { referenceNo: "ENS-2026-000001" }, include: { beneficiary: true } });
  const question = `يرجى إرفاق صورة الفاتورة قبل 20 ديسمبر 2026 وإفادتنا بمبلغ 39 SAR. للتواصل على 0551234567 باسم ${c0.beneficiary.fullName}.`;
  const s = await setup("ja", "AWAITING_CLARIFICATION", question);
  try {
    const page = await signInAs(browser, s.c.beneficiary.email);
    await page.goto(`/beneficiary/complaints/${s.c.id}`);
    await expect(page.getByText("يرجى إرفاق صورة الفاتورة قبل 20 ديسمبر 2026")).toBeVisible(); // the official text is untouched
    const box = page.getByTestId(`translate-request-${s.r!.id}`);
    await expect(box.getByText("この依頼の文面だけが翻訳サービスに送られ")).toBeVisible();
    await box.getByRole("button", { name: "翻訳する" }).click();
    await expect(box.getByText("機械翻訳であり、正式なものではありません")).toBeVisible();
    await expect(box.getByTestId("translated-request")).toContainText("[MOCK Japanese]");
    await expect(box.getByTestId("translated-request")).toContainText("20");
    await expect(box.getByTestId("translated-request")).toContainText("39 SAR");
    const sent = ((await (await request.get(`${MOCK}/last-explain`)).json()) as { text: string }).text;
    expect(sent).not.toContain("0551234567");
    expect(sent).not.toContain(c0.beneficiary.fullName.split(" ")[0]);
    expect(sent).toContain("ZZPHONE");
    expect(sent).toContain("20 ديسمبر 2026"); // dates and amounts are sent as written
  } finally { await s.undo(); }
});

test("a translation that loses a number is rejected and never shown", async ({ browser }) => {
  const s = await setup("ja", "AWAITING_CLARIFICATION", "DROPNUM أرسل الإيصال قبل 25 ديسمبر 2026.");
  try {
    const page = await signInAs(browser, s.c.beneficiary.email);
    await page.goto(`/beneficiary/complaints/${s.c.id}`);
    const box = page.getByTestId(`translate-request-${s.r!.id}`);
    await box.getByRole("button", { name: "翻訳する" }).click();
    await expect(box.getByRole("alert")).toContainText("現在翻訳できません");
    await expect(box.getByTestId("translated-request")).toHaveCount(0);
  } finally { await s.undo(); }
});

test("both providers down: the Japanese failure message appears and the original request remains", async ({ browser, request }) => {
  const s = await setup("ja", "AWAITING_CLARIFICATION", "أرسل الإيصال قبل 25 ديسمبر 2026.");
  try {
    await request.post(`${MOCK}/control`, { data: { groq: 500, cloudflare: 500 } });
    const page = await signInAs(browser, s.c.beneficiary.email);
    await page.goto(`/beneficiary/complaints/${s.c.id}`);
    const box = page.getByTestId(`translate-request-${s.r!.id}`);
    await box.getByRole("button", { name: "翻訳する" }).click();
    await expect(box.getByRole("alert")).toContainText("現在翻訳できません");
    await expect(page.getByText("أرسل الإيصال قبل 25 ديسمبر 2026.")).toBeVisible();
  } finally {
    await request.post(`${MOCK}/control`, { data: { groq: 200, cloudflare: 200 } });
    await new Promise((r) => setTimeout(r, 1500)); // the refused providers stay paused for up to a second (PROVIDER_PAUSE_CAP_S); do not leak that into the next spec
    await s.undo();
  }
});
