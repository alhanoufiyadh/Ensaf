"use server";

import { detectLanguage } from "@/lib/translate/detect";
import { SOURCE_CODES } from "@/lib/translate/languages";
// All complaint lifecycle actions. Each one: authenticates → checks role and
// object ownership → validates input → applies the transition through the
// central engine → writes notifications and audit IN ONE TRANSACTION.
import { OUTCOME_EN } from "@/lib/i18n/labels";
import { bi } from "@/lib/i18n/messages";
import { z } from "zod";
import { db, type Tx } from "@/lib/db";
import { runAction, type ActionState } from "@/lib/action";
import { MAX_OPEN_PER_PROVIDER, OUTCOME_LABELS, outcomeNeedsAction, type Outcome } from "@/lib/constants";
import {
  assignSchema, complaintSchema, decisionSchema, implementationSchema, infoRequestSchema, noteSchema, reasonSchema,
  reportSchema, responseSchema, sendForImplementationSchema,
} from "@/lib/validation";
import { actionUser } from "@/server/auth/guards";
import { clientIp, type SessionUser } from "@/server/auth/session";
import { canSeeComplaint } from "@/server/access";
import { committeeState } from "@/server/services/committee";
import { audit } from "@/server/services/audit";
import { rateLimit, isBot, BOT_ERROR } from "@/server/services/abuse";
import { validateFiles, storeFile, type ValidFile } from "@/server/services/files";
import { notifyRole, notifyUsers, notifyWithCopies } from "@/server/services/notify";
import { sendEmail } from "@/server/services/messaging";
import { nextReferenceNo } from "@/server/services/complaints";
import { applyTransition, DomainError } from "@/server/workflow/engine";
import { REASSIGNABLE, isFinal } from "@/server/workflow/transitions";
import { fmtDate } from "@/lib/format";
import { LEGAL_CHECKLIST, RESEARCH_CHECKLIST } from "@/lib/checklists";

const idOf = (fd: FormData, key = "complaintId") => {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n) || n < 1) throw new DomainError(bi("معرّف غير صالح.", "Invalid identifier."));
  return n;
};
const link = {
  ben: (id: number) => `/beneficiary/complaints/${id}`,
  adm: (id: number) => `/admin/complaints/${id}`,
  res: (id: number) => `/researcher/complaints/${id}`,
  com: (id: number) => `/committee/complaints/${id}`,
};

async function loadFiles(fd: FormData): Promise<ValidFile[]> {
  const entries = fd.getAll("files").filter((f) => typeof f !== "string" && f.size > 0);
  if (entries.length) await rateLimit("upload");
  const { error, files } = await validateFiles(fd.getAll("files"));
  if (error) throw new FileError(error);
  return files;
}
class FileError extends DomainError {}

async function saveAttachments(
  tx: Tx,
  files: ValidFile[],
  base: { complaintId: number; uploadedById: number; context: string; infoRequestId?: number; implementationReportId?: number },
  ip: string | null,
) {
  for (const f of files) {
    const storedName = await storeFile(f);
    const a = await tx.attachment.create({ data: { ...base, originalName: f.originalName, storedName, mimeType: f.mimeType, sizeBytes: f.size } });
    await audit(tx, { userId: base.uploadedById, action: "FILE_UPLOADED", entityType: "Attachment", entityId: a.id, newValue: { complaintId: base.complaintId, name: f.originalName, size: f.size, context: base.context }, ipAddress: ip });
  }
}

/** Loads a complaint the actor is allowed to act on, or throws. */
async function ownComplaint(u: SessionUser, id: number) {
  const c = await db.complaint.findUnique({ where: { id }, include: { provider: true } });
  if (!c || !(await canSeeComplaint(u, id))) throw new DomainError(bi("الشكوى غير موجودة أو لا تملك صلاحية الوصول إليها.", "The complaint does not exist or you do not have access to it."));
  if (u.role === "RESEARCHER" && c.researcherId !== u.id) throw new DomainError(bi("هذه الشكوى غير مسندة إليك.", "This complaint is not assigned to you."));
  return c;
}

// ───────────── Beneficiary ─────────────

/** T1 — submit a complaint (FR-BEN-01/02). */
export async function submitComplaintAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("BENEFICIARY");
    if (isBot(fd)) return { error: BOT_ERROR };
    await rateLimit("complaint");
    const v = complaintSchema.parse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "files")));
    const files = await loadFiles(fd);
    // Optional approved machine translation: the translation becomes the working description and the beneficiary's own text is kept.
    const translated = String(fd.get("translatedDescription") ?? "").trim();
    const tTarget = fd.get("translationTarget");
    const hasTranslation = translated.length > 0 && (tTarget === "ar" || tTarget === "en");
    if (translated.length > 0 && !hasTranslation) return { error: bi("لغة الترجمة غير صالحة.", "The translation language is not valid."), fieldErrors: { description: bi("لغة الترجمة غير صالحة", "The translation language is not valid") } };
    const translatedSubject = String(fd.get("translatedSubject") ?? "").trim();
    const hasTranslatedSubject = hasTranslation && translatedSubject.length > 0;
    if (hasTranslatedSubject && (translatedSubject.length < 5 || translatedSubject.length > 150)) return { error: bi("عنوان الترجمة قصير جداً أو طويل جداً.", "The translated title is too short or too long."), fieldErrors: { subject: bi("راجع العنوان المترجم (5 إلى 150 حرفاً)", "Review the translated title (5 to 150 characters)") } };
    const chosenSource = String(fd.get("translationSource") ?? "");
    if (hasTranslation && (translated.length < 30 || translated.length > 3000)) return { error: bi("الترجمة قصيرة جداً أو طويلة جداً.", "The translation is too short or too long."), fieldErrors: { description: bi("راجع الترجمة (30 إلى 3000 حرف)", "Review the translation (30 to 3000 characters)") } };
    const provider = await db.serviceProvider.findFirst({ where: { id: v.providerId, isActive: true } });
    const category = await db.complaintCategory.findFirst({ where: { id: v.categoryId, isActive: true } });
    if (!provider) return { error: bi("مقدم الخدمة غير متاح.", "This service provider is not available."), fieldErrors: { providerId: bi("اختر مقدم خدمة من القائمة", "Select a provider from the list") } };
    if (!category) return { error: bi("التصنيف غير متاح.", "This category is not available."), fieldErrors: { categoryId: bi("اختر تصنيفاً من القائمة", "Select a category from the list") } };
    const ip = await clientIp();
    const c = await db.$transaction(async (tx) => {
      // First take the writer lock. The counter is rolled back on rejection.
      const referenceNo = await nextReferenceNo(tx);
      const openSame = await tx.complaint.count({ where: { beneficiaryId: me.id, providerId: v.providerId, status: { notIn: ["CLOSED", "REJECTED"] } } });
      if (openSame >= MAX_OPEN_PER_PROVIDER)
        throw new DomainError(bi("وصلت إلى الحد الأقصى للشكاوى المفتوحة ضد مقدم الخدمة نفسه.", "You have reached the limit for open complaints against this provider."));
      const c = await tx.complaint.create({
        data: {
          referenceNo, beneficiaryId: me.id, providerId: v.providerId, categoryId: v.categoryId, subject: hasTranslatedSubject ? translatedSubject : v.subject, description: hasTranslation ? translated : v.description,
          ...(hasTranslation ? { originalDescription: v.description, ...(hasTranslatedSubject ? { originalSubject: v.subject } : {}), originalLanguage: (SOURCE_CODES.has(chosenSource) ? chosenSource : detectLanguage(v.description)?.code) ?? null, translationTarget: tTarget as string, translatedAt: new Date() } : {}),
          incidentDate: v.incidentDate, providerReference: v.providerReference || null, status: "SUBMITTED",
        },
      });
      await tx.statusHistory.create({ data: { complaintId: c.id, fromStatus: null, toStatus: "SUBMITTED", actorId: me.id, isPublic: true, comment: bi("تم استلام الشكوى", "Complaint received") } });
      await saveAttachments(tx, files, { complaintId: c.id, uploadedById: me.id, context: "COMPLAINT" }, ip);
      await audit(tx, { userId: me.id, action: "COMPLAINT_CREATED", entityType: "Complaint", entityId: c.id, newValue: { referenceNo, provider: provider.nameAr, files: files.length, ...(hasTranslation ? { translation: tTarget } : {}) }, ipAddress: ip });
      await notifyRole(tx, "ADMIN", { title: bi("شكوى جديدة", "New complaint"), body: bi(`وردت الشكوى ${referenceNo} ضد ${provider.nameAr}.`, `Complaint ${referenceNo} was received against ${provider.nameEn ?? provider.nameAr}.`), link: link.adm(c.id) });
      await notifyWithCopies(tx, me.id, { title: bi("تم استلام شكواك", "Your complaint was received"), body: bi(`رقم شكواك المرجعي ${referenceNo}. سنبلغك بكل تحديث على حالتها.`, `Your reference number is ${referenceNo}. We will tell you about every update.`), link: link.ben(c.id) });
      await tx.complaintDraft.upsert({ where: { userId: me.id }, create: { userId: me.id }, update: { fields: null, revision: { increment: 1 } } });
      return c;
    });
    return { ok: true, redirectTo: `/beneficiary/complaints/${c.id}/submitted`, message: bi("تم إرسال الشكوى بنجاح.", "Your complaint has been submitted.") };
  });
}

/** FR-BEN-05 — add supporting documents to an open complaint. */
export async function addComplaintFilesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("BENEFICIARY");
    const id = idOf(fd);
    const c = await ownComplaint(me, id);
    if (isFinal(c.status)) throw new DomainError(bi("لا يمكن إضافة مرفقات إلى شكوى مغلقة أو مرفوضة.", "Documents cannot be added to a closed or rejected complaint."));
    const files = await loadFiles(fd);
    if (!files.length) return { error: bi("اختر ملفاً واحداً على الأقل.", "Choose at least one file."), fieldErrors: { files: bi("اختر ملفاً واحداً على الأقل", "Choose at least one file") } };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await saveAttachments(tx, files, { complaintId: id, uploadedById: me.id, context: "COMPLAINT" }, ip);
      await tx.complaint.update({ where: { id }, data: { updatedAt: new Date() } });
      await notifyUsers(tx, [c.researcherId], { title: bi("مرفقات جديدة من المستفيد", "New files from the beneficiary"), body: bi(`أضاف المستفيد ${files.length} مرفق إلى الشكوى ${c.referenceNo}.`, `The beneficiary added ${files.length} file(s) to complaint ${c.referenceNo}.`), link: link.res(id) });
    });
    return { ok: true, message: files.length === 1 ? bi("تم رفع المرفق.", "The document was uploaded.") : bi(`تم رفع ${files.length} مرفقات.`, `${files.length} documents were uploaded.`) };
  });
}

// ───────────── Complaint manager ─────────────

/** T2 */
export async function startScreeningAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = idOf(fd);
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await applyTransition(tx, { complaintId: id, key: "T2_START_SCREENING", actorRole: "ADMIN", actorId: me.id, ip });
      const c = await tx.complaint.findUniqueOrThrow({ where: { id } });
      await notifyUsers(tx, [c.beneficiaryId], { title: bi("شكواك قيد الفرز", "Your complaint is being screened"), body: bi(`بدأ فريق الشكاوى مراجعة الشكوى ${c.referenceNo}.`, `The complaints team has started reviewing complaint ${c.referenceNo}.`), link: link.ben(id) });
    });
    return { ok: true, message: bi("بدأ فرز الشكوى.", "Screening started.") };
  });
}

/** T3 */
export async function rejectComplaintAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = idOf(fd);
    const { reason } = reasonSchema.parse({ reason: fd.get("reason") });
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await applyTransition(tx, { complaintId: id, key: "T3_REJECT", actorRole: "ADMIN", actorId: me.id, comment: reason, ip });
      const c = await tx.complaint.findUniqueOrThrow({ where: { id } });
      await notifyWithCopies(tx, c.beneficiaryId, { title: bi("تعذّر قبول شكواك", "Your complaint could not be accepted"), body: bi(`الشكوى ${c.referenceNo}: ${reason}`, `Complaint ${c.referenceNo}: ${reason}`), link: link.ben(id) });
    });
    return { ok: true, message: bi("رُفضت الشكوى وأُبلغ المستفيد بالسبب.", "The complaint was rejected and the beneficiary was told why.") };
  });
}

/** T4 (assign) and T5 (reassign). Team is taken from the chosen researcher (BR-CMP-07). */
export async function assignComplaintAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = idOf(fd);
    const researcherId = Number(fd.get("researcherId"));
    if (!researcherId) return { error: bi("اختر الباحث.", "Select a researcher."), fieldErrors: { researcherId: bi("اختر الباحث", "Select a researcher") } };
    const r = await db.user.findFirst({ where: { id: researcherId, role: "RESEARCHER", isActive: true }, include: { team: true } });
    if (!r?.teamId) return { error: bi("الباحث المختار غير متاح أو غير مرتبط بفريق.", "The selected researcher is unavailable or not in a team."), fieldErrors: { researcherId: bi("اختر باحثاً نشطاً", "Select an active researcher") } };
    const v = assignSchema.parse({ teamId: r.teamId, researcherId, reason: fd.get("reason") || undefined, recommendedId: fd.get("recommendedId") || undefined });
    const c = await db.complaint.findUnique({ where: { id } });
    if (!c) throw new DomainError(bi("الشكوى غير موجودة.", "The complaint does not exist."));
    const ip = await clientIp();
    const isReassign = c.status !== "UNDER_REVIEW";
    if (isReassign) {
      if (!REASSIGNABLE.includes(c.status as never)) throw new DomainError(bi("لا يمكن إعادة الإسناد في هذه المرحلة.", "The complaint cannot be reassigned at this stage."));
      if (c.researcherId === researcherId) return { error: bi("الشكوى مسندة لهذا الباحث بالفعل.", "The complaint is already assigned to this researcher."), fieldErrors: { researcherId: bi("اختر باحثاً آخر", "Select a different researcher") } };
      if (!v.reason || v.reason.length < 10) return { error: bi("سبب إعادة الإسناد مطلوب.", "A reason for reassignment is required."), fieldErrors: { reason: bi("اكتب سبب إعادة الإسناد (10 أحرف على الأقل)", "Give a reason for reassignment (at least 10 characters)") } };
    }
    await db.$transaction(async (tx) => {
      await tx.assignment.create({
        data: { complaintId: id, teamId: r.teamId!, researcherId, previousResearcherId: c.researcherId, assignedById: me.id, reason: v.reason ?? null, followedRecommendation: v.recommendedId === researcherId },
      });
      if (isReassign) {
        await tx.complaint.update({ where: { id }, data: { researcherId, teamId: r.teamId } });
        await tx.statusHistory.create({ data: { complaintId: id, fromStatus: c.status, toStatus: c.status, actorId: me.id, isPublic: false, comment: bi(`أُعيد الإسناد إلى ${r.fullName}: ${v.reason}`, `Reassigned to ${r.fullName}: ${v.reason}`) } });
        await audit(tx, { userId: me.id, action: "REASSIGNED", entityType: "Complaint", entityId: id, oldValue: { researcherId: c.researcherId }, newValue: { researcherId, teamId: r.teamId }, reason: v.reason, ipAddress: ip });
        await notifyUsers(tx, [c.researcherId], { title: bi("أُعيد إسناد شكوى", "Complaint reassigned"), body: bi(`أُعيد إسناد الشكوى ${c.referenceNo} إلى باحث آخر.`, `Complaint ${c.referenceNo} was reassigned to another researcher.`), link: "/researcher" });
        await notifyUsers(tx, [researcherId], { title: bi("أُسندت إليك شكوى", "Complaint assigned to you"), body: bi(`أُعيد إسناد الشكوى ${c.referenceNo} إليك.`, `Complaint ${c.referenceNo} was reassigned to you.`), link: link.res(id) });
      } else {
        await applyTransition(tx, { complaintId: id, key: "T4_ASSIGN", actorRole: "ADMIN", actorId: me.id, comment: bi(`أُسندت إلى ${r.team?.nameAr}`, `Assigned to ${r.team?.nameEn ?? r.team?.nameAr}`), data: { researcherId, teamId: r.teamId }, ip });
        await audit(tx, { userId: me.id, action: "ASSIGNED", entityType: "Complaint", entityId: id, newValue: { researcherId, teamId: r.teamId, followedRecommendation: v.recommendedId === researcherId }, ipAddress: ip });
        await notifyUsers(tx, [researcherId], { title: bi("شكوى جديدة مسندة إليك", "New complaint assigned to you"), body: bi(`أُسندت إليك الشكوى ${c.referenceNo}.`, `Complaint ${c.referenceNo} was assigned to you.`), link: link.res(id) });
        await notifyUsers(tx, [c.beneficiaryId], { title: bi("شكواك قيد الدراسة", "Your complaint is under study"), body: bi(`أُحيلت الشكوى ${c.referenceNo} إلى باحث مختص لدراستها.`, `Complaint ${c.referenceNo} has been assigned to a researcher.`), link: link.ben(id) });
      }
    });
    return { ok: true, message: isReassign ? bi(`أُعيد إسناد الشكوى إلى ${r.fullName}.`, `Complaint reassigned to ${r.fullName}.`) : bi(`أُسندت الشكوى إلى ${r.fullName}.`, `Complaint assigned to ${r.fullName}.`) };
  });
}

/** T12 */
export async function sendForImplementationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = idOf(fd);
    const { dueDate } = sendForImplementationSchema.parse({ dueDate: fd.get("dueDate") });
    const c = await db.complaint.findUnique({ where: { id }, include: { decision: true, provider: true } });
    if (!c?.decision) throw new DomainError(bi("لا يوجد قرار صادر لهذه الشكوى.", "No decision has been issued for this complaint."));
    if (!outcomeNeedsAction(c.decision.outcome)) throw new DomainError(bi("القرار لا يتطلب تنفيذاً من مقدم الخدمة. أغلق الشكوى بدلاً من ذلك.", "The decision needs no action from the provider. Close the complaint instead."));
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await applyTransition(tx, { complaintId: id, key: "T12_SEND_FOR_IMPLEMENTATION", actorRole: "ADMIN", actorId: me.id, comment: bi(`مهلة التنفيذ حتى ${fmtDate(dueDate)}`, `Implementation due by ${fmtDate(dueDate, "en")}`), data: { implementationDueDate: dueDate }, ip });
      await notifyRole(tx, "PROVIDER_REP", { title: bi("قرار واجب التنفيذ", "Decision to implement"), body: bi(`يجب تنفيذ القرار في الشكوى ${c.referenceNo} قبل ${fmtDate(dueDate)}.`, `The decision on complaint ${c.referenceNo} must be implemented by ${fmtDate(dueDate, "en")}.`), link: `/provider/decisions/${id}` }, { providerId: c.providerId });
      await sendEmail(tx, c.provider.contactEmail, `قرار واجب التنفيذ — ${c.referenceNo}`, `صدر القرار ${c.decision!.decisionNo} ويلزم تنفيذه قبل ${fmtDate(dueDate)}.`);
      await notifyUsers(tx, [c.beneficiaryId], { title: bi("القرار قيد التنفيذ", "The decision is being implemented"), body: bi(`أُبلغ مقدم الخدمة بالقرار في الشكوى ${c.referenceNo}، ومهلة التنفيذ ${fmtDate(dueDate)}.`, `The provider has been told about the decision on complaint ${c.referenceNo}. It must be implemented by ${fmtDate(dueDate, "en")}.`), link: link.ben(id) });
      await notifyUsers(tx, [c.researcherId], { title: bi("قرار أُحيل للتنفيذ", "Decision sent for implementation"), body: bi(`أُحيل القرار في الشكوى ${c.referenceNo} إلى مقدم الخدمة للتنفيذ.`, `The decision on complaint ${c.referenceNo} was sent to the provider for implementation.`), link: link.res(id) });
    });
    return { ok: true, message: bi("أُحيل القرار إلى مقدم الخدمة للتنفيذ.", "The decision was sent to the provider for implementation.") };
  });
}

/** T13 (dismissed decision) and T17 (resolved). */
export async function closeComplaintAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = idOf(fd);
    const note = String(fd.get("reason") ?? "").trim() || null;
    const c = await db.complaint.findUnique({ where: { id }, include: { decision: true } });
    if (!c) throw new DomainError(bi("الشكوى غير موجودة.", "The complaint does not exist."));
    const key = c.status === "RESOLVED" ? "T17_CLOSE_RESOLVED" : "T13_CLOSE_DISMISSED";
    if (key === "T13_CLOSE_DISMISSED" && c.decision && outcomeNeedsAction(c.decision.outcome))
      throw new DomainError(bi("القرار يتطلب تنفيذاً من مقدم الخدمة؛ لا يمكن إغلاق الشكوى قبل التحقق من التنفيذ.", "The decision requires action from the provider; the complaint cannot be closed before implementation is verified."));
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await applyTransition(tx, { complaintId: id, key, actorRole: "ADMIN", actorId: me.id, comment: note ?? (key === "T17_CLOSE_RESOLVED" ? bi("أُغلقت الشكوى بعد التحقق من تنفيذ القرار", "Closed after the implementation was verified") : bi("أُغلقت الشكوى بعد إبلاغ الأطراف بالقرار", "Closed after the parties were told of the decision")), ip });
      await notifyWithCopies(tx, c.beneficiaryId, { title: bi("أُغلقت شكواك", "Your complaint is closed"), body: bi(`أُغلقت الشكوى ${c.referenceNo} بعد استكمال جميع الإجراءات.`, `Complaint ${c.referenceNo} was closed after all steps were completed.`), link: link.ben(id) });
      await notifyUsers(tx, [c.researcherId], { title: bi("أُغلقت شكوى", "Complaint closed"), body: bi(`أُغلقت الشكوى ${c.referenceNo}.`, `Complaint ${c.referenceNo} was closed.`), link: link.res(id) });
    });
    return { ok: true, message: bi("أُغلقت الشكوى.", "The complaint was closed.") };
  });
}

// ───────────── Researcher ─────────────

/** T6 */
export async function startInvestigationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER");
    const id = idOf(fd);
    await ownComplaint(me, id);
    const ip = await clientIp();
    await db.$transaction((tx) => applyTransition(tx, { complaintId: id, key: "T6_START_INVESTIGATION", actorRole: "RESEARCHER", actorId: me.id, ip }));
    return { ok: true, message: bi("بدأت دراسة الشكوى.", "The study has started.") };
  });
}

/** FR-RES-04 + automatic T7. */
export async function createInfoRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER");
    const id = idOf(fd);
    const c = await ownComplaint(me, id);
    if (!["UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)) throw new DomainError(bi("يمكن إرسال طلبات الإفادة أثناء الدراسة فقط.", "Response requests can only be sent during the study."));
    const v = infoRequestSchema.parse({ ...Object.fromEntries([...fd.entries()].filter(([k]) => k !== "files")), departmentId: fd.get("departmentId") || undefined });
    if (v.targetType === "DEPARTMENT" && !(await db.department.findFirst({ where: { id: v.departmentId, isActive: true } })))
      return { error: bi("الإدارة غير متاحة.", "The department is unavailable."), fieldErrors: { departmentId: bi("اختر إدارة من القائمة", "Select a department from the list") } };
    const files = await loadFiles(fd);
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const eligible = await tx.$executeRaw`UPDATE "Complaint" SET "status" = "status"
        WHERE "id" = ${id} AND "researcherId" = ${me.id} AND "status" IN ('UNDER_INVESTIGATION', 'AWAITING_CLARIFICATION')`;
      if (eligible !== 1) throw new DomainError(bi("يمكن إرسال طلبات الإفادة أثناء الدراسة فقط.", "Response requests can only be sent during the study."));
      const current = await tx.complaint.findUniqueOrThrow({ where: { id }, select: { status: true } });
      const r = await tx.infoRequest.create({
        data: {
          complaintId: id, requestedById: me.id, targetType: v.targetType, question: v.question, dueDate: v.dueDate,
          departmentId: v.targetType === "DEPARTMENT" ? v.departmentId : null,
          providerId: v.targetType === "PROVIDER" ? c.providerId : null, // BR-REQ-01: only the complaint's own provider
        },
      });
      await saveAttachments(tx, files, { complaintId: id, uploadedById: me.id, context: "REQUEST", infoRequestId: r.id }, ip);
      await audit(tx, { userId: me.id, action: "REQUEST_CREATED", entityType: "InfoRequest", entityId: r.id, newValue: { complaintId: id, target: v.targetType, dueDate: v.dueDate }, ipAddress: ip });
      if (current.status === "UNDER_INVESTIGATION")
        await applyTransition(tx, { complaintId: id, key: "T7_AWAIT_CLARIFICATION", actorRole: "SYSTEM", actorId: me.id, comment: v.targetType === "PROVIDER" ? bi("طلب إفادة من مقدم الخدمة", "Response requested from the provider") : v.targetType === "BENEFICIARY" ? bi("طلب معلومات إضافية من المستفيد", "Additional information requested from the beneficiary") : bi("طلب إفادة من إدارة داخلية", "Response requested from an internal department"), ip });
      const n = { title: bi("طلب إفادة جديد", "New response request"), body: bi(`طلب إفادة بشأن الشكوى ${c.referenceNo}، مطلوب الرد قبل ${fmtDate(v.dueDate)}.`, `A response is requested on complaint ${c.referenceNo}, due by ${fmtDate(v.dueDate, "en")}.`) };
      if (v.targetType === "PROVIDER") await notifyRole(tx, "PROVIDER_REP", { ...n, link: `/provider/requests/${r.id}` }, { providerId: c.providerId });
      else if (v.targetType === "BENEFICIARY")
        await notifyWithCopies(tx, c.beneficiaryId, { title: bi("مطلوب منك معلومات إضافية", "We need more information from you"), body: bi(`نحتاج معلومات أو مستندات إضافية لشكواك ${c.referenceNo} قبل ${fmtDate(v.dueDate)}.`, `We need more information or documents for your complaint ${c.referenceNo} by ${fmtDate(v.dueDate, "en")}.`), link: link.ben(id) });
      else await notifyRole(tx, "DEPARTMENT_REP", { ...n, link: `/department/requests/${r.id}` }, { departmentId: v.departmentId });
    });
    return { ok: true, message: bi("أُرسل طلب الإفادة.", "Response request sent.") };
  });
}

/** FR-RES-06 + automatic T8 when nothing remains open. */
export async function cancelInfoRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER");
    const rid = idOf(fd, "requestId");
    const { reason } = reasonSchema.parse({ reason: fd.get("reason") });
    const r = await db.infoRequest.findUnique({ where: { id: rid } });
    if (!r) throw new DomainError(bi("الطلب غير موجود.", "The request does not exist."));
    await ownComplaint(me, r.complaintId);
    if (r.status !== "OPEN") throw new DomainError(bi("لا يمكن إلغاء طلب تم الرد عليه أو أُلغي مسبقاً.", "A request that was answered or already cancelled cannot be cancelled."));
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const cancelled = await tx.infoRequest.updateMany({ where: { id: rid, status: "OPEN" }, data: { status: "CANCELLED", cancelReason: reason } });
      if (cancelled.count !== 1) throw new DomainError(bi("لم يعد طلب الإفادة مفتوحاً.", "This request is no longer open."));
      await audit(tx, { userId: me.id, action: "REQUEST_CANCELLED", entityType: "InfoRequest", entityId: rid, reason, ipAddress: ip });
      await maybeClarificationDone(tx, r.complaintId, me.id, ip);
    });
    return { ok: true, message: bi("أُلغي طلب الإفادة.", "Response request cancelled.") };
  });
}

async function maybeClarificationDone(tx: Tx, complaintId: number, actorId: number, ip: string | null) {
  const c = await tx.complaint.findUniqueOrThrow({ where: { id: complaintId } });
  const open = await tx.infoRequest.count({ where: { complaintId, status: "OPEN" } });
  if (c.status === "AWAITING_CLARIFICATION" && open === 0) {
    await applyTransition(tx, { complaintId, key: "T8_CLARIFICATION_DONE", actorRole: "SYSTEM", actorId, comment: bi("اكتملت الإفادات المطلوبة", "All requested responses received"), ip });
    return true;
  }
  return false;
}

export async function addNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER", "ADMIN");
    const id = idOf(fd);
    await ownComplaint(me, id);
    const { body } = noteSchema.parse({ body: fd.get("body") });
    await db.$transaction(async (tx) => {
      const n = await tx.internalNote.create({ data: { complaintId: id, authorId: me.id, body } });
      await audit(tx, { userId: me.id, action: "NOTE_ADDED", entityType: "InternalNote", entityId: n.id, newValue: { complaintId: id } });
    });
    return { ok: true, message: bi("أُضيفت الملاحظة الداخلية.", "Internal note added.") };
  });
}

/** FR-RES-08 — save draft; with intent=submit also applies T9 (FR-RES-09). */
export async function saveReportAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER");
    const id = idOf(fd);
    const c = await ownComplaint(me, id);
    if (!["UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)) throw new DomainError(bi("لا يمكن تعديل نتائج الدراسة في هذه المرحلة.", "The findings cannot be changed at this stage."));
    const v = reportSchema.parse({
      facts: fd.get("facts") || undefined, findings: fd.get("findings"), recommendedOutcome: fd.get("recommendedOutcome"), recommendationText: fd.get("recommendationText"),
      recommendedAction: fd.get("recommendedAction") || undefined,
    });
    if (v.recommendedOutcome !== "DISMISSED" && (!v.recommendedAction || v.recommendedAction.length < 10))
      return { error: bi("حدّد الإجراء التصحيحي المقترح.", "Describe the proposed corrective action."), fieldErrors: { recommendedAction: bi("الإجراء التصحيحي المقترح مطلوب عند التوصية بقبول الشكوى (10 أحرف على الأقل)", "A proposed corrective action is required when recommending acceptance (at least 10 characters)") } };
    const submit = fd.get("intent") === "submit";
    if (submit && (!v.facts || v.facts.length < 20))
      return { error: bi("اكتب وقائع الحالة قبل الرفع إلى اللجنة.", "Write the case facts before sending to the committee."), fieldErrors: { facts: bi("وقائع الحالة مطلوبة عند الرفع إلى اللجنة (20 حرفًا على الأقل)", "Case facts are required to send to the committee (at least 20 characters)") } };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const before = await tx.investigationReport.findUnique({ where: { complaintId: id } });
      await tx.investigationReport.upsert({
        where: { complaintId: id },
        create: { complaintId: id, researcherId: me.id, ...v, facts: v.facts ?? null, recommendedAction: v.recommendedAction ?? null },
        update: { ...v, facts: v.facts ?? null, recommendedAction: v.recommendedAction ?? null, researcherId: me.id },
      });
      await audit(tx, { userId: me.id, action: "REPORT_SAVED", entityType: "InvestigationReport", entityId: id, oldValue: before ? { recommendedOutcome: before.recommendedOutcome } : undefined, newValue: { recommendedOutcome: v.recommendedOutcome, submit }, ipAddress: ip });
      if (submit) {
        const open = await tx.infoRequest.count({ where: { complaintId: id, status: "OPEN" } });
        if (open > 0) throw new DomainError(bi(`لا يمكن الرفع إلى اللجنة مع وجود ${open} طلب إفادة مفتوح. انتظر الرد أو ألغِ الطلب.`, `You cannot send this to the committee with ${open} open response request(s). Wait for the reply or cancel the request.`));
        const returned = c.returnCount > 0;
        await applyTransition(tx, { complaintId: id, key: "T9_SUBMIT_TO_COMMITTEE", actorRole: "RESEARCHER", actorId: me.id, comment: returned ? bi("أُعيد رفع الشكوى بعد استكمال الدراسة", "Resubmitted after completing the study") : bi("رُفعت نتائج الدراسة والتوصية إلى اللجنة", "Findings and recommendation sent to the committee"), ip });
        await tx.investigationReport.update({ where: { complaintId: id }, data: { submittedAt: new Date() } });
        await notifyRole(tx, "COMMITTEE_MEMBER", { title: bi("شكوى معروضة على اللجنة", "Complaint before the committee"), body: bi(`الشكوى ${c.referenceNo} جاهزة للنظر وإصدار القرار.`, `Complaint ${c.referenceNo} is ready for review and a decision.`), link: link.com(id) });
        await notifyUsers(tx, [c.beneficiaryId], { title: bi("شكواك معروضة على اللجنة", "Your complaint is with the committee"), body: bi(`اكتملت دراسة الشكوى ${c.referenceNo} ورُفعت إلى اللجنة.`, `The study of complaint ${c.referenceNo} is complete and it has gone to the committee.`), link: link.ben(id) });
      }
    });
    return { ok: true, message: submit ? bi("رُفعت الشكوى إلى اللجنة.", "Sent to the committee.") : bi("حُفظت المسودة.", "Draft saved.") };
  });
}

/** T15 / T16 — verify or reject the provider's implementation report (FR-RES-10). */
export async function reviewImplementationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("RESEARCHER");
    const reportId = idOf(fd, "reportId");
    const verdict = z.enum(["VERIFIED", "REJECTED"], { error: bi("اختر نتيجة التحقق", "Select a verification result") }).parse(fd.get("verdict"));
    const note = String(fd.get("reason") ?? "").trim();
    if (verdict === "REJECTED" && note.length < 10) return { error: bi("سبب الرفض مطلوب.", "A reason for rejection is required."), fieldErrors: { reason: bi("اكتب سبب رفض بلاغ التنفيذ (10 أحرف على الأقل)", "Give a reason for rejecting the report (at least 10 characters)") } };
    if (verdict === "VERIFIED" && note.length < 5) return { error: bi("ملاحظة التحقق مطلوبة.", "A verification note is required."), fieldErrors: { reason: bi("اكتب ما تحققت منه (5 أحرف على الأقل)", "Describe what you verified (at least 5 characters)") } };
    const r = await db.implementationReport.findUnique({ where: { id: reportId } });
    if (!r) throw new DomainError(bi("البلاغ غير موجود.", "The report does not exist."));
    const c = await ownComplaint(me, r.complaintId);
    if (r.status !== "SUBMITTED") throw new DomainError(bi("تمت مراجعة هذا البلاغ مسبقاً.", "This report has already been reviewed."));
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      await tx.implementationReport.update({ where: { id: reportId }, data: { status: verdict, reviewedById: me.id, reviewNote: note, reviewedAt: new Date() } });
      if (verdict === "VERIFIED") {
        await applyTransition(tx, { complaintId: c.id, key: "T16_VERIFY_IMPLEMENTATION", actorRole: "RESEARCHER", actorId: me.id, comment: note, ip });
        await audit(tx, { userId: me.id, action: "IMPLEMENTATION_VERIFIED", entityType: "ImplementationReport", entityId: reportId, reason: note, ipAddress: ip });
        await notifyUsers(tx, [c.beneficiaryId], { title: bi("تم تنفيذ القرار", "The decision was implemented"), body: bi(`تحققنا من تنفيذ مقدم الخدمة للقرار في الشكوى ${c.referenceNo}.`, `We verified that the provider implemented the decision on complaint ${c.referenceNo}.`), link: link.ben(c.id) });
        await notifyRole(tx, "ADMIN", { title: bi("شكوى جاهزة للإغلاق", "Complaint ready to close"), body: bi(`تم التحقق من التنفيذ في الشكوى ${c.referenceNo}.`, `Implementation was verified on complaint ${c.referenceNo}.`), link: link.adm(c.id) });
      } else {
        await applyTransition(tx, { complaintId: c.id, key: "T15_REJECT_IMPLEMENTATION", actorRole: "RESEARCHER", actorId: me.id, comment: note, ip });
        await audit(tx, { userId: me.id, action: "IMPLEMENTATION_REJECTED", entityType: "ImplementationReport", entityId: reportId, reason: note, ipAddress: ip });
        await notifyRole(tx, "PROVIDER_REP", { title: bi("رُفض بلاغ التنفيذ", "Implementation report rejected"), body: bi(`رُفض بلاغ التنفيذ في الشكوى ${c.referenceNo}: ${note}`, `The implementation report on complaint ${c.referenceNo} was rejected: ${note}`), link: `/provider/decisions/${c.id}` }, { providerId: c.providerId });
      }
    });
    return { ok: true, message: verdict === "VERIFIED" ? bi("تم التحقق من التنفيذ.", "Implementation verified.") : bi("رُفض بلاغ التنفيذ وأُبلغ مقدم الخدمة.", "The report was rejected and the provider was notified.") };
  });
}

// ───────────── Department / provider responses ─────────────

/** FR-DEP-03 / FR-SP-02 + automatic T8. */
export async function respondInfoRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("DEPARTMENT_REP", "PROVIDER_REP", "BENEFICIARY");
    const rid = idOf(fd, "requestId");
    const r = await db.infoRequest.findUnique({ where: { id: rid }, include: { complaint: true } });
    const mine =
      r &&
      (me.role === "DEPARTMENT_REP"
        ? r.targetType === "DEPARTMENT" && r.departmentId === me.departmentId
        : me.role === "PROVIDER_REP"
          ? r.targetType === "PROVIDER" && r.providerId === me.providerId
          : r.targetType === "BENEFICIARY" && r.complaint.beneficiaryId === me.id);
    if (!r || !mine) throw new DomainError(bi("الطلب غير موجود أو غير موجّه إلى جهتك.", "The request does not exist or is not addressed to your organisation."));
    if (r.status !== "OPEN") throw new DomainError(r.status === "ANSWERED" ? bi("تم الرد على هذا الطلب مسبقاً.", "This request has already been answered.") : bi("أُلغي هذا الطلب.", "This request was cancelled."));
    const { responseText } = responseSchema.parse({ responseText: fd.get("responseText") });
    const files = await loadFiles(fd);
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const upd = await tx.infoRequest.updateMany({ where: { id: rid, status: "OPEN" }, data: { status: "ANSWERED", responseText, respondedById: me.id, respondedAt: new Date() } });
      if (upd.count !== 1) throw new DomainError(bi("تم الرد على هذا الطلب للتو. حدّث الصفحة.", "This request was just answered. Refresh the page."));
      await saveAttachments(tx, files, { complaintId: r.complaintId, uploadedById: me.id, context: "RESPONSE", infoRequestId: rid }, ip);
      await audit(tx, { userId: me.id, action: "REQUEST_ANSWERED", entityType: "InfoRequest", entityId: rid, newValue: { files: files.length }, ipAddress: ip });
      await notifyUsers(tx, [r.requestedById, r.complaint.researcherId], { title: bi("ورد رد على طلب إفادة", "Response received"), body: me.role === "BENEFICIARY" ? bi(`أرسل المستفيد المعلومات المطلوبة في الشكوى ${r.complaint.referenceNo}.`, `The beneficiary sent the requested information on complaint ${r.complaint.referenceNo}.`) : bi(`ورد رد ${me.orgName ?? ""} على طلب الإفادة في الشكوى ${r.complaint.referenceNo}.`, `${me.orgNameEn ?? me.orgName ?? ""} responded to the request on complaint ${r.complaint.referenceNo}.`), link: link.res(r.complaintId) });
      await maybeClarificationDone(tx, r.complaintId, me.id, ip);
    });
    return { ok: true, message: me.role === "BENEFICIARY" ? bi("أُرسلت المعلومات إلى الباحث.", "Your information was sent to the researcher.") : bi("أُرسل الرد بنجاح.", "Response sent.") };
  });
}

/** T14 — provider reports implementation with evidence (FR-SP-04). */
export async function reportImplementationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("PROVIDER_REP");
    const id = idOf(fd);
    const c = await db.complaint.findUnique({ where: { id }, include: { decision: true } });
    if (!c || c.providerId !== me.providerId || !c.decision) throw new DomainError(bi("القرار غير موجود أو لا يخص جهتك.", "The decision does not exist or does not concern your organisation."));
    const { description } = implementationSchema.parse({ description: fd.get("description") });
    const files = await loadFiles(fd);
    if (!files.length) return { error: bi("أرفق ما يثبت التنفيذ.", "Attach evidence of implementation."), fieldErrors: { files: bi("أرفق مستنداً واحداً على الأقل يثبت التنفيذ", "Attach at least one document as evidence") } };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const r = await tx.implementationReport.create({ data: { complaintId: id, decisionId: c.decision!.id, submittedById: me.id, description } });
      await saveAttachments(tx, files, { complaintId: id, uploadedById: me.id, context: "IMPLEMENTATION", implementationReportId: r.id }, ip);
      await applyTransition(tx, { complaintId: id, key: "T14_REPORT_IMPLEMENTATION", actorRole: "PROVIDER_REP", actorId: me.id, comment: bi("أبلغ مقدم الخدمة عن التنفيذ", "The provider reported implementation"), ip });
      await audit(tx, { userId: me.id, action: "IMPLEMENTATION_REPORTED", entityType: "ImplementationReport", entityId: r.id, newValue: { files: files.length }, ipAddress: ip });
      await notifyUsers(tx, [c.researcherId], { title: bi("بلاغ تنفيذ بانتظار التحقق", "Implementation report to verify"), body: bi(`أبلغ مقدم الخدمة عن تنفيذ القرار في الشكوى ${c.referenceNo}.`, `The provider reported implementing the decision on complaint ${c.referenceNo}.`), link: link.res(id) });
    });
    return { ok: true, message: bi("أُرسل بلاغ التنفيذ للتحقق.", "Implementation report sent for verification.") };
  });
}

// ───────────── Committee ─────────────

/** T10 */
export async function returnToResearcherAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("COMMITTEE_MEMBER");
    const id = idOf(fd);
    const { reason } = reasonSchema.parse({ reason: fd.get("reason") });
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const c = await tx.complaint.findUniqueOrThrow({ where: { id } });
      if ((await tx.committeeDeclaration.findUnique({ where: { complaintId_memberId: { complaintId: id, memberId: me.id } } }))?.status !== "CLEAR") throw new DomainError(bi("أقرّ بعدم وجود تعارض مصالح أولاً، ولا يمكن للمتنحّي إعادة الشكوى.", "Declare no conflict of interest first; a recused member cannot return the case."));
      await applyTransition(tx, { complaintId: id, key: "T10_RETURN", actorRole: "COMMITTEE_MEMBER", actorId: me.id, comment: reason, data: { returnCount: { increment: 1 } }, ip });
      await tx.committeeReturn.create({ data: { complaintId: id, memberId: me.id, reason } });
      await tx.investigationReport.updateMany({ where: { complaintId: id }, data: { submittedAt: null } });
      await audit(tx, { userId: me.id, action: "COMMITTEE_RETURN", entityType: "Complaint", entityId: id, reason, ipAddress: ip });
      await notifyUsers(tx, [c.researcherId], { title: bi("أُعيدت شكوى لاستكمال الدراسة", "Complaint returned for further study"), body: bi(`أعادت اللجنة الشكوى ${c.referenceNo}: ${reason}`, `The committee returned complaint ${c.referenceNo}: ${reason}`), link: link.res(id) });
    });
    return { ok: true, redirectTo: "/committee", message: bi("أُعيدت الشكوى إلى الباحث لاستكمال الدراسة.", "The complaint was returned to the researcher.") };
  });
}

/** T11 — issue the final decision (FR-COM-03) and notify all parties (FR-FUP-01). */
export async function issueDecisionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("COMMITTEE_MEMBER");
    const id = idOf(fd);
    const v = decisionSchema.parse({
      outcome: fd.get("outcome"), decisionText: fd.get("decisionText"), justification: fd.get("justification"), correctiveAction: fd.get("correctiveAction") || undefined,
    });
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const eligible = await tx.$executeRaw`UPDATE "Complaint" SET "status" = "status"
        WHERE "id" = ${id} AND "status" = 'COMMITTEE_REVIEW'`;
      if (eligible !== 1) throw new DomainError(bi("لم تعد الشكوى بانتظار قرار اللجنة.", "The complaint is no longer awaiting a committee decision."));
      const c = await tx.complaint.findUniqueOrThrow({ where: { id }, include: { provider: true } });
      const gov = await committeeState(id, tx);
      if (gov.statusOf(me.id) !== "CLEAR") throw new DomainError(bi("لا يمكنك إصدار القرار قبل الإقرار بعدم وجود تعارض مصالح، أو بعد التنحي.", "You cannot issue the decision without a no-conflict declaration, or after recusing."));
      if (gov.state.state !== "ready") throw new DomainError(bi(gov.state.reason[0], gov.state.reason[1]));
      if (gov.state.majority !== v.outcome) throw new DomainError(bi("يجب أن يطابق القرار نتيجة أغلبية الأصوات.", "The decision must match the majority vote outcome."));
      if (await tx.decision.findUnique({ where: { complaintId: id } })) throw new DomainError(bi("صدر قرار في هذه الشكوى مسبقاً.", "A decision has already been issued on this complaint."));
      const year = new Date().getFullYear();
      const seq = (await tx.decision.count({ where: { decisionNo: { startsWith: `DEC-${year}-` } } })) + 1;
      const decisionNo = `DEC-${year}-${String(seq).padStart(4, "0")}`;
      const d = await tx.decision.create({
        data: { complaintId: id, decisionNo, outcome: v.outcome, decisionText: v.decisionText, justification: v.justification, correctiveAction: outcomeNeedsAction(v.outcome) ? v.correctiveAction! : null, issuedById: me.id },
      });
      await applyTransition(tx, { complaintId: id, key: "T11_ISSUE_DECISION", actorRole: "COMMITTEE_MEMBER", actorId: me.id, comment: bi(`صدر القرار رقم ${decisionNo}`, `Decision ${decisionNo} issued`), ip });
      await audit(tx, { userId: me.id, action: "DECISION_ISSUED", entityType: "Decision", entityId: d.id, newValue: { decisionNo, outcome: v.outcome, votes: gov.counted.length, quorum: gov.quorum, majority: gov.state.majority }, ipAddress: ip });
      const label = OUTCOME_LABELS[v.outcome as Outcome];
      await notifyWithCopies(tx, c.beneficiaryId, { title: bi("صدر قرار في شكواك", "A decision was issued on your complaint"), body: bi(`صدر القرار ${decisionNo} في الشكوى ${c.referenceNo}: ${label}. يمكنك الاطلاع على القرار ومسوّغاته.`, `Decision ${decisionNo} was issued on complaint ${c.referenceNo}: ${OUTCOME_EN[v.outcome as Outcome]}. You can read the decision and its reasons.`), link: link.ben(id) });
      await notifyUsers(tx, [c.researcherId], { title: bi("صدر قرار في شكوى", "Decision issued"), body: bi(`صدر القرار ${decisionNo} في الشكوى ${c.referenceNo}: ${label}.`, `Decision ${decisionNo} was issued on complaint ${c.referenceNo}: ${OUTCOME_EN[v.outcome as Outcome]}.`), link: link.res(id) });
      await notifyRole(tx, "ADMIN", { title: bi("قرار بانتظار الإجراء", "Decision awaiting action"), body: bi(`صدر القرار ${decisionNo} في الشكوى ${c.referenceNo}: ${label}. ${outcomeNeedsAction(v.outcome) ? "يلزم إحالته للتنفيذ." : "يمكن إغلاق الشكوى."}`, `Decision ${decisionNo} was issued on complaint ${c.referenceNo}: ${OUTCOME_EN[v.outcome as Outcome]}. ${outcomeNeedsAction(v.outcome) ? "It must be sent for implementation." : "The complaint can be closed."}`), link: link.adm(id) });
    });
    return { ok: true, redirectTo: `/committee/complaints/${id}`, message: bi("صدر القرار وأُبلغت الأطراف المعنية.", "Decision issued and the parties notified.") };
  });
}

// ───────────── Researcher investigation checklist ─────────────

/** Saves which checklist items are done; only the assigned researcher, only while studying. */
export async function saveResearchChecklistAction(complaintId: number, done: string[]): Promise<{ ok: boolean }> {
  try {
    const me = await actionUser("RESEARCHER");
    const c = await ownComplaint(me, complaintId);
    if (!["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)) return { ok: false };
    const keys = done.filter((k) => RESEARCH_CHECKLIST.some((i) => i.key === k));
    await db.complaint.update({ where: { id: complaintId }, data: { researchChecklist: JSON.stringify(keys) } });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ───────────── Legal department workspace ─────────────
async function ownDepartmentRequest(requestId: number) {
  const me = await actionUser("DEPARTMENT_REP");
  const r = await db.infoRequest.findFirst({ where: { id: requestId, departmentId: me.departmentId ?? -1, targetType: "DEPARTMENT" }, select: { id: true, status: true, draftResponse: true } });
  return { me, r };
}

/** Saves the legal checklist for a request addressed to the user's department. */
export async function saveLegalChecklistAction(requestId: number, done: string[]): Promise<{ ok: boolean }> {
  try {
    const { r } = await ownDepartmentRequest(requestId);
    if (!r || r.status !== "OPEN") return { ok: false };
    const keys = done.filter((k) => LEGAL_CHECKLIST.some((i) => i.key === k));
    await db.infoRequest.update({ where: { id: requestId }, data: { checklist: JSON.stringify(keys) } });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Saves the opinion draft so the reviewer can come back to it. */
export async function saveLegalDraftAction(requestId: number, text: string): Promise<{ ok: boolean }> {
  try {
    const { me, r } = await ownDepartmentRequest(requestId);
    if (!r || r.status !== "OPEN" || typeof text !== "string" || text.length > 5000) return { ok: false };
    await db.$transaction(async (tx) => {
      await tx.infoRequest.update({ where: { id: requestId }, data: { draftResponse: text } });
      await audit(tx, { userId: me.id, action: "LEGAL_DRAFT_SAVED", entityType: "InfoRequest", entityId: requestId, newValue: { length: text.length } });
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
