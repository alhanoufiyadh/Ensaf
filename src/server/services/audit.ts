import type { Tx } from "@/lib/db";

export type AuditEntry = {
  userId: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string | null;
  ipAddress?: string | null;
};

/** Append-only audit record. Always called inside the same transaction as the change. */
export async function audit(tx: Tx, e: AuditEntry) {
  await tx.auditLog.create({
    data: {
      userId: e.userId,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId == null ? null : String(e.entityId),
      oldValue: e.oldValue === undefined ? null : JSON.stringify(e.oldValue),
      newValue: e.newValue === undefined ? null : JSON.stringify(e.newValue),
      reason: e.reason ?? null,
      ipAddress: e.ipAddress ?? null,
    },
  });
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  LOGIN: "تسجيل دخول",
  VOTE_CAST: "تصويت عضو اللجنة",
  SYSTEMIC_CONFIRMED: "تأكيد مشكلة منهجية",
  SYSTEMIC_WITHDRAWN: "سحب تأكيد مشكلة منهجية",
  VOTE_REMOVED: "إزالة صوت بسبب التنحي",
  COMMITTEE_DECLARATION: "إقرار بعدم تعارض المصالح",
  COMMITTEE_RECUSED: "تنحٍّ عن النظر في شكوى",
  DEMO_ROLE_SWITCH: "تبديل الدور التجريبي",
  LEGAL_DRAFT_SAVED: "حفظ مسودة رأي قانوني",
  LOGIN_OTP: "تسجيل دخول برمز التحقق",
  LOGIN_FAILED: "محاولة دخول فاشلة",
  ACCOUNT_LOCKED: "قفل الحساب مؤقتاً",
  OTP_SENT: "إرسال رمز تحقق",
  OTP_FAILED: "رمز تحقق خاطئ",
  LOGOUT: "تسجيل خروج",
  REGISTER: "تسجيل مستفيد جديد",
  PASSWORD_CHANGED: "تغيير كلمة المرور",
  COMPLAINT_CREATED: "تقديم شكوى",
  STATUS_CHANGED: "تغيير حالة",
  ASSIGNED: "إسناد",
  REASSIGNED: "إعادة إسناد",
  FILE_UPLOADED: "رفع مرفق",
  FILE_DOWNLOADED: "تنزيل مرفق",
  REQUEST_CREATED: "إرسال طلب إفادة",
  REQUEST_ANSWERED: "الرد على طلب إفادة",
  REQUEST_CANCELLED: "إلغاء طلب إفادة",
  NOTE_ADDED: "إضافة ملاحظة داخلية",
  REPORT_SAVED: "حفظ نتائج الدراسة",
  COMMITTEE_RETURN: "إعادة من اللجنة",
  DECISION_ISSUED: "إصدار قرار",
  IMPLEMENTATION_REPORTED: "بلاغ تنفيذ",
  IMPLEMENTATION_VERIFIED: "تحقق من التنفيذ",
  IMPLEMENTATION_REJECTED: "رفض بلاغ التنفيذ",
  USER_CREATED: "إنشاء مستخدم",
  USER_UPDATED: "تعديل مستخدم",
  REFERENCE_UPDATED: "تعديل بيانات مرجعية",
  REFERENCE_CREATED: "إضافة بيانات مرجعية",
  REFERENCE_ACTIVATED: "تفعيل بيانات مرجعية",
  REFERENCE_DEACTIVATED: "إيقاف بيانات مرجعية",
  PROFILE_UPDATED: "تحديث الملف الشخصي",
  EVALUATOR_ROLE_SWITCH: "تبديل دور في تجربة التحكيم",
  EXPORT_XLSX: "تصدير تقرير Excel",
  EXPORT_PDF: "تصدير تقرير PDF",
  EXPORT_CSV: "تصدير تقرير",
};
