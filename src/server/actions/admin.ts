"use server";
import { isSharedDemoAccount } from "@/lib/demo";
import { z } from "zod";
import { db } from "@/lib/db";
import { runAction, type ActionState } from "@/lib/action";
import { actionUser } from "@/server/auth/guards";
import { clientIp } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { passwordSchema, userSchema, emailSchema } from "@/lib/validation";
import { audit } from "@/server/services/audit";
import { DomainError } from "@/server/workflow/engine";
import { SECTORS } from "@/lib/constants";
import { bi, V } from "@/lib/i18n/messages";

const fields = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string" && v !== "")) as Record<string, string>;

/** FR-ADM: create or edit an account. Organisation links are cleared when they do not apply to the role. */
export async function saveUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const id = Number(fd.get("id")) || null;
    const v = userSchema.parse(fields(fd));
    if (!id || v.password) z.object({ password: passwordSchema }).parse({ password: v.password });
    const clash = await db.user.findFirst({ where: { OR: [{ email: v.email }, { mobile: v.mobile }], ...(id ? { id: { not: id } } : {}) } });
    if (clash) return { fieldErrors: clash.email === v.email ? { email: bi("البريد الإلكتروني مستخدم لحساب آخر", "This email address is used by another account") } : { mobile: bi("رقم الجوال مستخدم لحساب آخر", "This mobile number is used by another account") } };
    if (id === me.id && (v.role !== "ADMIN" || v.isActive !== "on")) throw new DomainError(bi("لا يمكنك تغيير دورك أو تعطيل حسابك بنفسك.", "You cannot change your own role or deactivate your own account."));
    // Shared demo manager: may add ordinary beneficiary accounts and edit names of other accounts,
    // never touch shared accounts, roles, status or passwords.
    if (isSharedDemoAccount(me.email)) {
      const target = id ? await db.user.findUnique({ where: { id } }) : null;
      if (target && isSharedDemoAccount(target.email)) throw new DomainError(bi("الحسابات التجريبية المشتركة للقراءة فقط.", "Shared demo accounts are read-only."));
      if (!target && v.role !== "BENEFICIARY") throw new DomainError(bi("في النسخة التجريبية يمكن إنشاء حسابات مستفيدين فقط.", "In the demo you can only create beneficiary accounts."));
      if (target && (v.role !== target.role || (v.isActive === "on") !== target.isActive || v.password || v.email !== target.email))
        throw new DomainError(bi("في النسخة التجريبية لا يمكن تغيير الدور أو الحالة أو البريد أو كلمة المرور.", "In the demo, role, status, email and password cannot be changed."));
    }
    const specializations = fd.getAll("specializations").map(Number).filter(Boolean);
    const data = {
      fullName: v.fullName, email: v.email, mobile: v.mobile, role: v.role, jobTitle: v.jobTitle || null, isActive: v.isActive === "on",
      teamId: v.role === "RESEARCHER" ? v.teamId! : null,
      departmentId: v.role === "DEPARTMENT_REP" ? v.departmentId! : null,
      providerId: v.role === "PROVIDER_REP" ? v.providerId! : null,
    };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const before = id ? await tx.user.findUniqueOrThrow({ where: { id } }) : null;
      const u = id
        ? await tx.user.update({ where: { id }, data: { ...data, ...(v.password ? { passwordHash: await hashPassword(v.password), failedLoginCount: 0, lockedUntil: null } : {}) } })
        : await tx.user.create({ data: { ...data, passwordHash: await hashPassword(v.password!) } });
      await tx.researcherCategory.deleteMany({ where: { researcherId: u.id } });
      if (v.role === "RESEARCHER" && specializations.length) await tx.researcherCategory.createMany({ data: specializations.map((categoryId) => ({ researcherId: u.id, categoryId })) });
      if (before && !data.isActive) await tx.session.deleteMany({ where: { userId: u.id } });
      const pick = (x: typeof data) => ({ fullName: x.fullName, email: x.email, mobile: x.mobile, role: x.role, isActive: x.isActive, teamId: x.teamId, departmentId: x.departmentId, providerId: x.providerId });
      await audit(tx, {
        userId: me.id, action: id ? "USER_UPDATED" : "USER_CREATED", entityType: "User", entityId: u.id,
        oldValue: before ? pick(before as typeof data) : undefined, newValue: { ...pick(data), passwordReset: !!(id && v.password), specializations }, ipAddress: ip,
      });
    });
    return { ok: true, redirectTo: "/admin/users", message: id ? bi("تم حفظ التعديلات.", "Changes saved.") : bi("تم إنشاء الحساب.", "Account created.") };
  });
}

// Required first, then length, so an empty field says "required" (same rule as lib/validation).
const refName = (max: number) => z.string({ error: V.required("refName") }).trim().min(1, V.required("refName")).min(3, V.minLength("refName", 3)).max(max, V.maxLength("refName", max));
const refNameEn = (max: number) => z.string().trim().max(max, V.maxLength("refNameEn", max)).optional();
const desc = z.string().trim().max(200).optional();
const REF = {
  provider: z.object({ nameAr: refName(80), nameEn: refNameEn(80), sector: z.enum(SECTORS, { error: V.choose("sector") }), licenseNo: z.string({ error: V.required("licenseNo") }).trim().min(1, V.required("licenseNo")).min(3, V.minLength("licenseNo", 3)).max(30), contactEmail: emailSchema }),
  category: z.object({ nameAr: refName(60), nameEn: refNameEn(60), description: desc, descriptionEn: desc }),
  department: z.object({ nameAr: refName(60), nameEn: refNameEn(60), description: desc }),
  team: z.object({ nameAr: refName(60), nameEn: refNameEn(60), description: desc }),
};
type Kind = keyof typeof REF;
const MODEL = { provider: "serviceProvider", category: "complaintCategory", department: "department", team: "team" } as const;
const ENTITY = { provider: "ServiceProvider", category: "ComplaintCategory", department: "Department", team: "Team" } as const;

/** Reference data (FR-ADM): add or edit providers, categories, departments, teams. */
export async function saveReferenceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const kind = String(fd.get("kind")) as Kind;
    if (!(kind in REF)) throw new DomainError(bi("نوع غير معروف.", "Unknown type."));
    const id = Number(fd.get("id")) || null;
    if (id && isSharedDemoAccount(me.email)) throw new DomainError(bi("في النسخة التجريبية يمكن إضافة بيانات مرجعية جديدة فقط، ولا يمكن تعديل القائمة.", "In the demo you can add reference data but not edit existing entries."));
    // Blank optional fields are sent as null on edit, so an English name can be cleared.
    const optional = kind === "category" ? ["nameEn", "description", "descriptionEn"] : kind === "provider" ? ["nameEn"] : ["nameEn", "description"];
    const parsed = REF[kind].parse(fields(fd)) as Record<string, string | undefined>;
    const data = { ...Object.fromEntries(optional.map((k) => [k, null])), ...parsed } as Record<string, string | null>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const model = (db as any)[MODEL[kind]];
    const dup = await model.findFirst({ where: { nameAr: data.nameAr, ...(id ? { id: { not: id } } : {}) } });
    if (dup) return { fieldErrors: { nameAr: bi("الاسم مستخدم مسبقاً", "This name is already in use") } };
    if (kind === "provider" && (await db.serviceProvider.findFirst({ where: { licenseNo: data.licenseNo ?? "", ...(id ? { id: { not: id } } : {}) } })))
      return { fieldErrors: { licenseNo: bi("رقم الترخيص مستخدم مسبقاً", "This licence number is already in use") } };
    await db.$transaction(async (tx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const m = (tx as any)[MODEL[kind]];
      const before = id ? await m.findUnique({ where: { id } }) : null;
      const row = id ? await m.update({ where: { id }, data }) : await m.create({ data });
      await audit(tx, { userId: me.id, action: id ? "REFERENCE_UPDATED" : "REFERENCE_CREATED", entityType: ENTITY[kind], entityId: row.id, oldValue: before ?? undefined, newValue: data, ipAddress: await clientIp() });
    });
    return { ok: true, message: id ? bi("تم حفظ التعديلات.", "Changes saved.") : bi("تمت الإضافة.", "Added.") };
  });
}

export async function toggleReferenceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const kind = String(fd.get("kind")) as Kind;
    const id = Number(fd.get("id"));
    if (!(kind in REF) || !id) throw new DomainError(bi("طلب غير صالح.", "Invalid request."));
    if (isSharedDemoAccount(me.email)) throw new DomainError(bi("في النسخة التجريبية لا يمكن تعطيل البيانات المرجعية.", "In the demo, reference data cannot be deactivated."));
    await db.$transaction(async (tx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const m = (tx as any)[MODEL[kind]];
      const row = await m.findUniqueOrThrow({ where: { id } });
      await m.update({ where: { id }, data: { isActive: !row.isActive } });
      await audit(tx, { userId: me.id, action: row.isActive ? "REFERENCE_DEACTIVATED" : "REFERENCE_ACTIVATED", entityType: ENTITY[kind], entityId: id, oldValue: { isActive: row.isActive }, newValue: { isActive: !row.isActive }, ipAddress: await clientIp() });
    });
    return { ok: true, message: bi("تم تحديث الحالة.", "Status updated.") };
  });
}

/** Early warning thresholds (configuration, not data). Shared demo accounts may read but not change them. */
export async function saveThresholdsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    if (isSharedDemoAccount(me.email)) throw new DomainError(bi("في النسخة التجريبية المشتركة لا يمكن تغيير الحدود.", "In the shared demo the thresholds cannot be changed."));
    const { THRESHOLD_FIELDS, THRESHOLD_SETTING_KEY, parseThresholds } = await import("@/lib/early-warning-config");
    const next: Record<string, number> = {};
    for (const f of THRESHOLD_FIELDS) {
      const v = Number(String(fd.get(f.key) ?? "").replace(",", "."));
      if (!Number.isFinite(v) || v < f.min || v > f.max) throw new DomainError(bi(`القيمة «${f.ar}» يجب أن تكون بين ${f.min} و${f.max}.`, `“${f.en}” must be between ${f.min} and ${f.max}.`));
      next[f.key] = v;
    }
    const before = await db.appSetting.findUnique({ where: { key: THRESHOLD_SETTING_KEY } });
    await db.$transaction(async (tx) => {
      await tx.appSetting.upsert({ where: { key: THRESHOLD_SETTING_KEY }, create: { key: THRESHOLD_SETTING_KEY, value: JSON.stringify(next) }, update: { value: JSON.stringify(next) } });
      await audit(tx, { userId: me.id, action: "THRESHOLDS_UPDATED", entityType: "AppSetting", entityId: 0, oldValue: parseThresholds(before?.value), newValue: next, ipAddress: await clientIp() });
    });
    return { ok: true, message: bi("تم حفظ الحدود.", "Thresholds saved.") };
  });
}

/** Confirms (or withdraws confirmation of) a detected pattern as a systemic problem. Reviewed by an administrator, with a reason, and audited. */
export async function confirmSystemicAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("ADMIN");
    const { SYSTEMIC_KEY, PATTERN_ALERT, parseConfirmed } = await import("@/lib/systemic");
    const alertId = String(fd.get("alertId") ?? "");
    const confirm = fd.get("decision") === "confirm";
    const note = String(fd.get("note") ?? "").trim().slice(0, 500);
    if (!PATTERN_ALERT.test(alertId)) throw new DomainError(bi("تنبيه غير صالح.", "Invalid alert."));
    if (confirm && note.length < 5) return { error: bi("اكتب سبب التأكيد بعد مراجعة الشكاوى (5 أحرف على الأقل).", "Write why you confirm it after reviewing the complaints (at least 5 characters)."), fieldErrors: { note: bi("السبب مطلوب.", "A reason is required.") } };
    await db.$transaction(async (tx) => {
      const row = await tx.appSetting.findUnique({ where: { key: SYSTEMIC_KEY } });
      const map = parseConfirmed(row?.value);
      const before = map[alertId] ?? null;
      if (confirm) map[alertId] = { by: me.fullName, at: new Date().toISOString(), note }; else delete map[alertId];
      await tx.appSetting.upsert({ where: { key: SYSTEMIC_KEY }, create: { key: SYSTEMIC_KEY, value: JSON.stringify(map) }, update: { value: JSON.stringify(map) } });
      await audit(tx, { userId: me.id, action: confirm ? "SYSTEMIC_CONFIRMED" : "SYSTEMIC_WITHDRAWN", entityType: "Alert", entityId: alertId, oldValue: before, newValue: confirm ? { note } : null, reason: confirm ? note : null, ipAddress: await clientIp() });
    });
    return { ok: true, message: confirm ? bi("سُجّل تأكيد المشكلة المنهجية.", "Systemic problem confirmed.") : bi("سُحب التأكيد؛ يعود إلى نمط مرصود.", "Confirmation withdrawn; it is a detected pattern again.") };
  });
}
