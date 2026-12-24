const ORIGIN = process.env.PUBLIC_URL!;
const welcomeSeen = { cookies: [], origins: [{ origin: ORIGIN, localStorage: [{ name: "ensaf.intro.seen", value: "1" }] }] };
import { test, expect, type Browser, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import path from "node:path";
import { writeFileSync } from "node:fs";

/*
 * TC-E2E-01 — One brand-new complaint travels the whole lifecycle through the UI,
 * signed in as each real role in its own browser context:
 * beneficiary → admin → researcher → provider → researcher → committee → admin → provider → researcher → admin → beneficiary.
 * After every step the database status is asserted, and a screenshot is saved for the user manual.
 */
const db = new PrismaClient({ datasources: { db: { url: process.env.PUBLIC_DB } } });
const PASSWORD = "Ensaf@2026";
const shot = async (_p: Page, _n: string) => {};
const fixture = (f: string) => path.resolve(__dirname, "../fixtures", f);
// Field labels carry a visual "*" when required, so match the label text with an optional trailing asterisk.
const lbl = (s: string) => new RegExp(`^\\s*${s}\\s*\\*?\\s*$`);

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1440, height: 900 }, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel(lbl("البريد الإلكتروني")).fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
const status = async (id: number) => (await db.complaint.findUniqueOrThrow({ where: { id } })).status;
const expectStatus = async (id: number, s: string) => expect.poll(() => status(id), { timeout: 15_000 }).toBe(s);

test.afterAll(() => db.$disconnect());

test("PERSIST-01 new visitor, full lifecycle across all roles on the public deployment", async ({ browser }) => {
  test.setTimeout(420_000);

  // 1 — Beneficiary submits through the 4-step wizard (FR-BEN-01/02, enhancement 1)
  // Controlled persistence test: a brand-new visitor registers through the public site (clearly labelled fictional data).
  const stamp = Date.now();
  const email = `persist-visitor-${stamp}@example.test`;
  const PW = "Persist@2026-Test";
  const usersBefore = await db.user.count();
  const ben = await (await browser.newContext({ storageState: welcomeSeen, viewport: { width: 1440, height: 900 }, locale: "ar-SA" })).newPage();
  await ben.goto("/register");
  await ben.locator('input[name="fullName"]').fill("زائر اختبار الحفظ (بيانات وهمية)");
  await ben.locator('select[name="identityType"]').selectOption("PASSPORT");
  await ben.locator('input[name="identityNumber"]').fill(`PT${String(stamp).slice(-8)}`);
  await ben.locator('input[name="mobile"]').fill(`059${String(stamp).slice(-7)}`);
  await ben.locator('input[name="email"]').fill(email);
  await ben.locator('input[name="password"]').fill(PW);
  await ben.locator('input[name="confirmPassword"]').fill(PW);
  await ben.getByRole("checkbox").check();
  await ben.getByRole("button", { name: "إنشاء الحساب", exact: true }).click();
  await ben.waitForURL(/\/beneficiary$/);
  const me = await db.user.findUniqueOrThrow({ where: { email } });
  expect(me).toMatchObject({ role: "BENEFICIARY", isVisitor: true, isActive: true });
  expect(await db.user.count()).toBe(usersBefore + 1); // exactly one new row, nothing else touched
  await ben.goto("/beneficiary/complaints/new");
  await ben.getByRole("button", { name: "التالي" }).click();
  await expect(ben.getByText("اختر مقدم الخدمة", { exact: true })).toBeVisible(); // step validation
  await ben.getByRole("button", { name: "مقدم الخدمة" }).click();
  await ben.getByRole("option", { name: /سحاب/ }).click();
  await ben.getByRole("radio", { name: /الفوترة والرسوم/ }).check();
  await shot(ben, "11-wizard-step1");
  await ben.getByRole("button", { name: "التالي" }).click();
  await ben.getByLabel(lbl("عنوان الشكوى")).fill("[اختبار حفظ البيانات - بيانات وهمية] احتساب رسوم تجوال دولي دون سفر");
  await ben.getByLabel(lbl("تفاصيل الشكوى")).fill("ظهرت في فاتورة نوفمبر رسوم تجوال دولي بقيمة 340 ريالاً رغم أنني لم أغادر المملكة، وطلبت من خدمة العملاء إلغاءها دون نتيجة.");
  await ben.getByLabel(lbl("تاريخ الواقعة")).fill(new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10));
  await ben.getByLabel(lbl("رقم البلاغ لدى مقدم الخدمة")).fill("SR-554210");
  await shot(ben, "12-wizard-step2");
  await ben.getByRole("button", { name: "التالي" }).click();
  await ben.locator('input[type="file"]').setInputFiles(fixture("invoice.pdf"));
  await ben.getByRole("button", { name: "التالي" }).click();
  await expect(ben.getByText("احتساب رسوم تجوال دولي دون سفر")).toBeVisible();
  await shot(ben, "13-wizard-review");
  await ben.getByRole("checkbox").check();
  await ben.getByRole("button", { name: "إرسال الشكوى" }).click();
  await ben.waitForURL(/\/beneficiary\/complaints\/\d+\/submitted/);
  const id = Number(ben.url().match(/complaints\/(\d+)/)![1]);
  expect(await db.complaint.count({ where: { id, beneficiaryId: me.id } })).toBe(1);
  const ref = (await ben.getByText(/ENS-\d{4}-\d{6}/).first().textContent())!.trim();
  expect(await db.complaint.count({ where: { referenceNo: ref } })).toBe(1); // unique reference
  writeFileSync(path.resolve(__dirname, "state.json"), JSON.stringify({ email, password: PW, id, ref, userId: me.id, usersBefore }));
  await shot(ben, "14-submitted");
  await expectStatus(id, "SUBMITTED");
  expect(await db.attachment.count({ where: { complaintId: id } })).toBe(1);
  expect(await db.simulatedMessage.count({ where: { body: { contains: ref } } })).toBeGreaterThan(0); // SMS/email copy

  // 2 — Admin screens and assigns with the recommendation (FR-ADM, enhancement 4)
  const admin = await signIn(browser, "admin@ensaf.test");
  await shot(admin, "20-admin-dashboard");
  const manager = await db.user.findUniqueOrThrow({ where: { email: "admin@ensaf.test" } });
  expect(await db.notification.count({ where: { userId: manager.id, link: `/admin/complaints/${id}`, body: { contains: ref } } })).toBe(1);
  await admin.goto(`/admin/complaints/${id}`);
  await admin.getByRole("button", { name: "بدء الفرز" }).click();
  await expectStatus(id, "UNDER_REVIEW");
  await expect(admin.getByText(/^قاعدة الترشيح/)).toBeVisible();
  await shot(admin, "21-admin-assign");
  await admin.getByRole("button", { name: "إسناد الشكوى" }).click();
  await expectStatus(id, "ASSIGNED");
  const c1 = await db.complaint.findUniqueOrThrow({ where: { id }, include: { researcher: true, assignments: true } });
  expect(c1.researcher).not.toBeNull();
  expect(c1.assignments[0].followedRecommendation).toBe(true);

  // 3 — Researcher starts the study and asks the provider (FR-RES-03/04, T6, T7)
  const res = await signIn(browser, c1.researcher!.email);
  await shot(res, "30-researcher-priority");
  await res.goto(`/researcher/complaints/${id}`);
  await res.getByRole("button", { name: "بدء الدراسة" }).click();
  await expectStatus(id, "UNDER_INVESTIGATION");
  await res.getByLabel(lbl("نص الطلب")).fill("يرجى تزويدنا بسجل استخدام الخط لشهر نوفمبر ومصدر رسوم التجوال المحتسبة.");
  await res.getByRole("button", { name: "إرسال الطلب" }).click();
  await expectStatus(id, "AWAITING_CLARIFICATION");
  await shot(res, "31-researcher-request-sent");

  // 4 — Provider responds (FR-SP-02, automatic T8)
  const prov = await signIn(browser, "rep@sahab-telecom.test");
  const reqRow = await db.infoRequest.findFirstOrThrow({ where: { complaintId: id } });
  await prov.goto(`/provider/requests/${reqRow.id}`);
  await prov.getByLabel(lbl("نص الرد")).fill("تبيّن من سجل الخط عدم وجود استخدام خارج المملكة، والرسوم ناتجة عن خطأ في ربط الباقة. نؤكد استعدادنا لعكسها.");
  await prov.locator('input[type="file"]').setInputFiles(fixture("invoice.pdf"));
  await shot(prov, "40-provider-respond");
  await prov.getByRole("button", { name: "إرسال الرد" }).click();
  await expectStatus(id, "UNDER_INVESTIGATION");
  expect((await db.infoRequest.findUniqueOrThrow({ where: { id: reqRow.id } })).status).toBe("ANSWERED");

  // The beneficiary and Legal respond to separate, concurrently open requests.
  await res.goto(`/researcher/complaints/${id}`);
  await res.locator("#requests summary").click();
  await res.locator('input[name="targetType"][value="BENEFICIARY"]').check();
  await res.getByLabel(lbl("نص الطلب")).fill("يرجى توضيح طريقة إبلاغ مقدم الخدمة بالرسوم المتنازع عليها.");
  await res.getByRole("button", { name: "إرسال الطلب" }).click();
  await expectStatus(id, "AWAITING_CLARIFICATION");
  await res.reload();
  await res.locator("#requests summary").click();
  await res.locator('input[name="targetType"][value="DEPARTMENT"]').check();
  const legalUser = await db.user.findUniqueOrThrow({ where: { email: "legal@ensaf.test" } });
  await res.locator('select[name="departmentId"]').selectOption(String(legalUser.departmentId));
  await res.getByLabel(lbl("نص الطلب")).fill("يرجى إبداء الرأي القانوني بشأن عكس رسوم التجوال دون استخدام.");
  await res.getByRole("button", { name: "إرسال الطلب" }).click();
  await expect.poll(() => db.infoRequest.count({ where: { complaintId: id, status: "OPEN" } })).toBe(2);
  const legalRequest = await db.infoRequest.findFirstOrThrow({ where: { complaintId: id, targetType: "DEPARTMENT" } });
  const legal = await signIn(browser, legalUser.email);
  await legal.goto(`/department/requests/${legalRequest.id}`);
  const privateOpinion = "يوصى بعكس رسوم التجوال لأسباب قانونية مرتبطة بثبوت عدم استخدام الخدمة.";
  await legal.getByRole("heading", { name: "تعليمات وإرشادات قانونية" }).waitFor();
  await legal.locator('textarea[name="responseText"]').fill(privateOpinion);
  await legal.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect(legal.getByText("توجد مسودة محفوظة.")).toBeVisible();
  await legal.reload();
  await expect(legal.locator('textarea[name="responseText"]')).toHaveValue(privateOpinion);
  await ben.goto(`/beneficiary/complaints/${id}`);
  await ben.locator('textarea[name="responseText"]').fill("تواصلت مع مقدم الخدمة عبر المحادثة، وأرفقت صورة من الفاتورة عند تسجيل البلاغ.");
  await Promise.all([
    legal.getByRole("button", { name: "إرسال الرأي" }).click(),
    ben.getByRole("button", { name: "إرسال الرد" }).click(),
  ]);
  await expectStatus(id, "UNDER_INVESTIGATION");
  expect(await db.infoRequest.count({ where: { complaintId: id, status: "ANSWERED" } })).toBe(3);
  await ben.reload();
  await expect(ben.getByText(privateOpinion)).toHaveCount(0);

  // 5 — Researcher writes findings and submits to the committee (FR-RES-08/09, T9)
  await res.goto(`/researcher/complaints/${id}`);
  await res.getByRole("textbox", { name: "1. وقائع الحالة" }).fill("اشترك المستفيد في باقة محلية واحتُسبت عليه رسوم تجوال خلال فترة لم يغادر فيها البلاد.");
  await res.getByRole("textbox", { name: "2. التحليل" }).fill("ثبت من رد مقدم الخدمة وسجل الاستخدام أن رسوم التجوال احتُسبت دون استخدام فعلي نتيجة خطأ في ربط الباقة.");
  await res.getByRole("combobox", { name: "3. التوصية", exact: true }).selectOption("UPHELD");
  await res.getByLabel(lbl("مسوّغات التوصية")).fill("إقرار مقدم الخدمة بالخطأ وعدم وجود استخدام خارج المملكة.");
  await res.getByLabel(lbl("4. التعويض أو المعالجة المقترحة")).fill("عكس رسوم التجوال البالغة 340 ريالاً في الفاتورة القادمة.");
  await shot(res, "32-researcher-findings");
  await res.getByRole("button", { name: "حفظ ورفع إلى اللجنة" }).click();
  await expectStatus(id, "COMMITTEE_REVIEW");

  // 6 — Committee issues the decision (FR-COM-03, T11)
  const com = await signIn(browser, "committee.chair@ensaf.test");
  const otherCommitteeSession = await signIn(browser, "committee.chair@ensaf.test");
  const committeePages = [com, otherCommitteeSession];
  const caseUrl = `/committee/complaints/${id}`;
  // Governance (training rules): the case is hidden until the member declares no conflict, and the decision waits for the quorum.
  await Promise.all(committeePages.map((page) => page.goto(caseUrl)));
  await expect(com.getByTestId("declaration-gate")).toBeVisible();
  await expect(com.getByText("ثبت من الدراسة")).toHaveCount(0);
  expect(await db.committeeVote.count({ where: { complaintId: id } })).toBe(0);
  await Promise.all(committeePages.map((page) => page.getByTestId("declare-clear").click()));
  await expect.poll(() => db.committeeDeclaration.count({ where: { complaintId: id, status: "CLEAR" } })).toBe(1); // the same member declared from two sessions
  await Promise.all(committeePages.map((page) => page.goto(caseUrl)));
  await Promise.all(committeePages.map((page) => page.getByLabel(lbl("صوتك")).selectOption("UPHELD")));
  await Promise.all(committeePages.map((page) => page.getByRole("button", { name: "تسجيل صوتي" }).click()));
  await Promise.all(committeePages.map((page) => expect(page.getByRole("button", { name: "تحديث صوتي" })).toBeVisible()));
  expect(await db.committeeVote.count({ where: { complaintId: id } })).toBe(1);
  expect(await db.committeeDeclaration.count({ where: { complaintId: id } })).toBe(1);
  await com.goto(caseUrl);
  await expect(com.getByTestId("decision-blocked")).toBeVisible(); // one vote of three: the quorum is not met
  for (const email of ["lamia.g@ensaf.test", "turki.a@ensaf.test"]) {
    const m = await signIn(browser, email);
    await m.goto(caseUrl);
    await m.getByTestId("declare-clear").click();
    await expect(m.getByText("سُجّل إقرارك")).toBeVisible();
    await m.goto(caseUrl);
    await m.getByLabel(lbl("صوتك")).selectOption("UPHELD");
    await m.getByRole("button", { name: "تسجيل صوتي" }).click();
    await expect(m.getByRole("button", { name: "تحديث صوتي" })).toBeVisible();
  }
  await Promise.all(committeePages.map((page) => page.goto(caseUrl)));
  await expect(com.getByTestId("voting-state")).toHaveAttribute("data-state", "ready");
  await Promise.all(committeePages.map(async (page) => {
    await expect(page.getByLabel(lbl("نتيجة القرار"))).toHaveValue("UPHELD");
    await page.getByLabel(lbl("نص القرار")).fill("قبول الشكوى وإلزام مقدم الخدمة بعكس رسوم التجوال المحتسبة دون استخدام.");
    await page.getByRole("textbox", { name: "المسوّغات", exact: true }).fill("ثبت من الدراسة وإفادة مقدم الخدمة أن الرسوم احتُسبت نتيجة خطأ في ربط الباقة دون استخدام فعلي.");
  }));
  await shot(com, "50-committee-decision");
  await Promise.all(committeePages.map((page) => page.getByRole("button", { name: "إصدار القرار" }).click()));
  await expectStatus(id, "DECISION_ISSUED");
  const decision = await db.decision.findUniqueOrThrow({ where: { complaintId: id } });
  expect(await db.decision.count({ where: { complaintId: id } })).toBe(1);
  expect(decision.decisionNo).toMatch(/^DEC-\d{4}-\d{4}$/);

  // 7 — Admin sends the decision for implementation (T12)
  await admin.goto(`/admin/complaints/${id}`);
  await admin.getByRole("button", { name: "إحالة القرار للتنفيذ" }).click();
  await expectStatus(id, "PENDING_IMPLEMENTATION");

  // 8 — Provider reports implementation with evidence (FR-SP-04, T14)
  await prov.goto(`/provider/decisions/${id}`);
  await prov.getByRole("button", { name: "إرسال بلاغ التنفيذ" }).click();
  // Empty field: the "required" message comes before the length rule (server validation, form kept).
  await expect(prov.getByText("وصف ما تم تنفيذه مطلوب")).toBeVisible();
  await prov.getByLabel(lbl("وصف ما تم تنفيذه")).fill("تم عكس مبلغ 340 ريالاً في حساب العميل بتاريخ اليوم، ويظهر الإشعار الدائن في الفاتورة القادمة.");
  await prov.locator('input[type="file"]').setInputFiles(fixture("evidence.png"));
  await shot(prov, "41-provider-implementation");
  await prov.getByRole("button", { name: "إرسال بلاغ التنفيذ" }).click();
  await expectStatus(id, "IMPLEMENTATION_REPORTED");

  // 9 — Researcher verifies (FR-RES-10, T16)
  await res.goto(`/researcher/complaints/${id}`);
  await res.getByLabel(lbl("ما تم التحقق منه")).fill("اطلعت على الإشعار الدائن المرفق ويطابق المبلغ المقرر.");
  await res.getByRole("button", { name: "اعتماد التنفيذ" }).click();
  await expectStatus(id, "RESOLVED");

  // 10 — Admin closes (T17)
  await admin.goto(`/admin/complaints/${id}`);
  await admin.getByRole("button", { name: "إغلاق الشكوى" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "تأكيد الإغلاق" }).click();
  await expectStatus(id, "CLOSED");
  await admin.reload();
  await shot(admin, "22-admin-closed");

  // 11 — Beneficiary sees the closed complaint, the decision, and a public-only timeline (BR-PRV-02)
  await ben.goto(`/beneficiary/complaints/${id}`);
  await expect(ben.getByText(decision.decisionNo, { exact: true })).toBeVisible();
  await expect(ben.getByText("تم إغلاق الشكوى").or(ben.getByText("مغلقة")).first()).toBeVisible();
  // internal correspondence (researcher question, provider reply) is never shown to the beneficiary
  await expect(ben.getByText(/سجل استخدام الخط لشهر نوفمبر/)).toHaveCount(0);
  await expect(ben.getByText(/خطأ في ربط الباقة\. نؤكد/)).toHaveCount(0);
  await shot(ben, "15-beneficiary-closed");

  // Integrity: one history row per status change, every change audited, timestamps ordered
  const hist = await db.statusHistory.findMany({ where: { complaintId: id }, orderBy: { id: "asc" } });
  expect(hist.map((h) => h.toStatus)).toEqual(["SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION", "UNDER_INVESTIGATION", "COMMITTEE_REVIEW", "DECISION_ISSUED", "PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"]);
  expect(await db.auditLog.count({ where: { entityType: "Complaint", entityId: String(id), action: "STATUS_CHANGED" } })).toBe(hist.length - 1);
  const notified = await db.notification.count({ where: { userId: me.id, body: { contains: ref } } });
  expect(notified).toBeGreaterThanOrEqual(4);
});
