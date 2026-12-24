import { welcomeSeen } from "./welcome-state";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// Committee governance (training rules): declaration gate, recusal, quorum, majority/tie, server-side enforcement, audit and timeline.
// Control of the quorum setting goes straight to the database, as an administrator's setting would.
const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
test.afterAll(() => db.$disconnect());
test.describe.configure({ mode: "serial" });
const PASSWORD = "Ensaf@2026";
const CHAIR = "committee.chair@ensaf.test", LAMIA = "lamia.g@ensaf.test", TURKI = "turki.a@ensaf.test", NOURA = "noura.q@ensaf.test";

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1440, height: 900 }, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
const caseId = async (ref: string) => (await db.complaint.findUniqueOrThrow({ where: { referenceNo: ref } })).id;
const setQuorum = (n: number | null) => n === null
  ? db.appSetting.deleteMany({ where: { key: "earlyWarning.thresholds" } })
  : db.appSetting.upsert({ where: { key: "earlyWarning.thresholds" }, create: { key: "earlyWarning.thresholds", value: JSON.stringify({ committeeQuorum: n }) }, update: { value: JSON.stringify({ committeeQuorum: n }) } });
async function declareAndVote(page: Page, id: number, outcome: string) {
  await page.goto(`/committee/complaints/${id}`);
  await page.getByTestId("declare-clear").click();
  await expect(page.getByText("سُجّل إقرارك")).toBeVisible();
  await page.goto(`/committee/complaints/${id}`);
  await page.getByLabel(/^\s*صوتك/).selectOption(outcome);
  await page.getByRole("button", { name: "تسجيل صوتي" }).click();
  await expect(page.getByRole("button", { name: "تحديث صوتي" })).toBeVisible();
}
async function fillDecision(page: Page, outcome: string) {
  await page.getByLabel(/^\s*نتيجة القرار/).selectOption(outcome);
  const action = page.getByLabel(/الإجراء المطلوب من مقدم الخدمة/);
  if (await action.count()) await action.fill("عكس المبلغ المحتسب في الفاتورة القادمة.");
  await page.getByLabel(/^\s*نص القرار/).fill("قرار تدريبي مبني على أغلبية الأصوات في اللجنة.");
  await page.getByRole("textbox", { name: "المسوّغات", exact: true }).fill("المسوّغات مكتوبة للتحقق من قواعد الحوكمة التدريبية فقط.");
  await page.getByRole("button", { name: "إصدار القرار" }).click();
}

test("the case is hidden until the member declares; one recusal does not block the decision because a fourth member can complete the quorum", async ({ browser }) => {
  await setQuorum(null);
  const id = await caseId("ENS-2026-000018");
  const subject = (await db.complaint.findUniqueOrThrow({ where: { id } })).subject;
  const chair = await signIn(browser, CHAIR);
  await chair.goto("/committee");
  await expect(chair.getByText("التفاصيل مخفية حتى تُقرّ بعدم وجود تعارض مصالح").first()).toBeVisible();
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("declaration-gate")).toBeVisible();
  await expect(chair.getByText(subject)).toHaveCount(0);
  expect(await db.committeeVote.count({ where: { complaintId: id } })).toBe(0);
  await declareAndVote(chair, id, "DISMISSED");
  await expect(chair.getByText(subject).first()).toBeVisible(); // visible after declaring
  const lamia = await signIn(browser, LAMIA);
  await declareAndVote(lamia, id, "DISMISSED");
  const turki = await signIn(browser, TURKI);
  await turki.goto(`/committee/complaints/${id}`);
  await turki.getByLabel(/أو التنحي عن هذه الشكوى/).fill("ربطتني بمقدم الخدمة علاقة عمل سابقة.");
  await turki.getByTestId("declare-recuse").click();
  await turki.waitForURL(/\/committee$/);
  await turki.goto(`/committee/complaints/${id}`);
  await expect(turki.getByText("تنحّيت عن هذه الشكوى", { exact: false }).first()).toBeVisible();
  await expect(turki.getByText(subject)).toHaveCount(0);
  const [recusal] = await db.committeeDeclaration.findMany({ where: { complaintId: id, status: "RECUSED" } });
  expect(recusal?.note).toContain("علاقة عمل");

  // One recusal leaves three eligible members for a quorum of three: two votes are cast, so the decision waits for the fourth member.
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("voting-state")).toHaveAttribute("data-state", "need_votes");
  await fillDecision(chair, "DISMISSED");
  await expect(chair.getByRole("alert").filter({ hasText: /صوّت 2 من 3/ })).toBeVisible();
  expect(await db.decision.count({ where: { complaintId: id } })).toBe(0);

  // The fourth member declares and votes: three votes of three eligible members decide.
  const noura = await signIn(browser, NOURA);
  await declareAndVote(noura, id, "DISMISSED");
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("voting-state")).toHaveAttribute("data-state", "ready");
  await fillDecision(chair, "DISMISSED");
  await expect.poll(() => db.decision.count({ where: { complaintId: id } })).toBe(1);

  // Everything is in the audit trail, and the timeline respects roles.
  const actions = (await db.auditLog.findMany({ where: { entityType: "Complaint", entityId: String(id) } })).map((a) => a.action);
  for (const a of ["COMMITTEE_DECLARATION", "COMMITTEE_RECUSED", "VOTE_CAST"]) expect(actions).toContain(a);
  const issued = await db.auditLog.findFirstOrThrow({ where: { action: "DECISION_ISSUED", newValue: { contains: "majority" } } });
  expect(JSON.parse(issued.newValue!)).toMatchObject({ quorum: 3, votes: 3, majority: "DISMISSED" });
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("decision-timeline")).toContainText("تصويت عضو اللجنة");
  await expect(chair.getByTestId("decision-timeline")).toContainText("تنحٍّ عن النظر في شكوى");
  const admin = await signIn(browser, "admin@ensaf.test");
  await admin.goto(`/admin/complaints/${id}`);
  await expect(admin.getByTestId("decision-timeline")).toContainText("إصدار قرار");
  await expect(admin.getByTestId("decision-timeline")).toContainText("تنحٍّ عن النظر في شكوى");
  await expect(admin.getByTestId("decision-timeline")).not.toContainText("تصويت عضو اللجنة"); // individual votes stay with the committee
  await expect(admin.getByTestId("next-step")).toBeVisible();
  await setQuorum(null);
});

test("a tie or a mismatching outcome is refused by the server, and a member who recused after opening the page cannot vote", async ({ browser }) => {
  await setQuorum(2);
  const id = await caseId("ENS-2026-000020");
  const chair = await signIn(browser, CHAIR);
  await declareAndVote(chair, id, "DISMISSED");
  const lamia = await signIn(browser, LAMIA);
  await declareAndVote(lamia, id, "UPHELD");
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("voting-state")).toHaveAttribute("data-state", "tie");
  await fillDecision(chair, "DISMISSED");
  await expect(chair.getByRole("alert").filter({ hasText: "لا أغلبية" })).toBeVisible();
  expect(await db.decision.count({ where: { complaintId: id } })).toBe(0);

  // Turki declares, opens the vote form, then is recused (as if a conflict surfaced in another tab): the server refuses the vote.
  const turki = await signIn(browser, TURKI);
  await turki.goto(`/committee/complaints/${id}`);
  await turki.getByTestId("declare-clear").click();
  await expect(turki.getByText("سُجّل إقرارك")).toBeVisible();
  await turki.goto(`/committee/complaints/${id}`);
  await turki.getByLabel(/^\s*صوتك/).selectOption("UPHELD");
  const turkiId = (await db.user.findUniqueOrThrow({ where: { email: TURKI } })).id;
  await db.committeeDeclaration.update({ where: { complaintId_memberId: { complaintId: id, memberId: turkiId } }, data: { status: "RECUSED", note: "تنحٍّ مسجّل لاختبار الخادم" } });
  await turki.getByRole("button", { name: "تسجيل صوتي" }).click();
  await expect(turki.getByRole("alert").filter({ hasText: "تنحّيت عن هذه الشكوى" })).toBeVisible();
  expect(await db.committeeVote.count({ where: { complaintId: id, memberId: turkiId } })).toBe(0);

  // The majority is DISMISSED once Lamia changes her vote; a different outcome is refused.
  await lamia.goto(`/committee/complaints/${id}`);
  await lamia.getByLabel(/^\s*صوتك/).selectOption("DISMISSED");
  await lamia.getByRole("button", { name: "تحديث صوتي" }).click();
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("voting-state")).toHaveAttribute("data-state", "ready");
  await fillDecision(chair, "UPHELD");
  await expect(chair.getByRole("alert").filter({ hasText: "يجب أن يطابق القرار نتيجة أغلبية الأصوات" })).toBeVisible();
  expect(await db.decision.count({ where: { complaintId: id } })).toBe(0);
  await setQuorum(null);
});

test("a vote without a valid declaration is neither shown nor counted toward quorum or majority", async ({ browser }) => {
  await setQuorum(null);
  const id = await caseId("ENS-2026-000017");
  const noura = await db.user.findUniqueOrThrow({ where: { email: NOURA } });
  // A legacy record: a vote on file with no declaration at all.
  await db.committeeVote.create({ data: { complaintId: id, memberId: noura.id, outcome: "UPHELD", comment: "legacy vote without declaration" } });
  const chair = await signIn(browser, CHAIR);
  await declareAndVote(chair, id, "DISMISSED");
  await chair.goto(`/committee/complaints/${id}`);
  await expect(chair.getByTestId("voting-state")).toHaveAttribute("data-state", "need_votes");
  await expect(chair.getByText("legacy vote without declaration")).toHaveCount(0);
  await expect(chair.getByTestId("voting-state")).toContainText(/1/);
  await fillDecision(chair, "UPHELD");
  expect(await db.decision.count({ where: { complaintId: id } })).toBe(0);
});
