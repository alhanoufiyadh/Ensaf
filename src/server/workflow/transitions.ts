// Complaint lifecycle: the single source of truth for statuses and transitions.
// Pure data + pure functions so it can be unit-tested without a database.
// Mirrors docs/planning/BUSINESS_RULES.md §1.

import type { Role } from "@/lib/constants";

export const STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED",
  "UNDER_INVESTIGATION",
  "AWAITING_CLARIFICATION",
  "COMMITTEE_REVIEW",
  "DECISION_ISSUED",
  "PENDING_IMPLEMENTATION",
  "IMPLEMENTATION_REPORTED",
  "RESOLVED",
  "CLOSED",
  "REJECTED",
] as const;
export type Status = (typeof STATUSES)[number];

export type Tone = "neutral" | "info" | "warning" | "progress" | "success" | "danger" | "brand";

export const STATUS_META: Record<
  Status,
  { label: string; publicLabel: string; tone: Tone; publicHint: string; stage: number }
> = {
  SUBMITTED: {
    label: "مقدمة",
    publicLabel: "مقدمة",
    tone: "neutral",
    stage: 1,
    publicHint: "استلمنا شكواك، وستُراجع للتأكد من اكتمال بياناتها واختصاص الهيئة بها.",
  },
  UNDER_REVIEW: {
    label: "قيد الفرز",
    publicLabel: "قيد المراجعة",
    tone: "info",
    stage: 1,
    publicHint: "نعمل حاليًا على مراجعة بيانات شكواك ومرفقاتها.",
  },
  ASSIGNED: {
    label: "مسندة",
    publicLabel: "قيد الدراسة",
    tone: "progress",
    stage: 2,
    publicHint: "أُحيلت شكواك إلى باحث مختص لدراستها وجمع الإفادات اللازمة.",
  },
  UNDER_INVESTIGATION: {
    label: "قيد الدراسة",
    publicLabel: "قيد الدراسة",
    tone: "progress",
    stage: 2,
    publicHint: "يدرس الباحث المختص شكواك ويطّلع على المستندات وإفادات الجهات ذات العلاقة.",
  },
  AWAITING_CLARIFICATION: {
    label: "بانتظار الإفادة",
    publicLabel: "قيد الدراسة",
    tone: "warning",
    stage: 2,
    publicHint: "يدرس الباحث المختص شكواك ويطّلع على المستندات وإفادات الجهات ذات العلاقة.",
  },
  COMMITTEE_REVIEW: {
    label: "معروضة على اللجنة",
    publicLabel: "قيد الدراسة",
    tone: "brand",
    stage: 3,
    publicHint: "اكتملت الدراسة وتراجع اللجنة نتائجها.",
  },
  DECISION_ISSUED: {
    label: "صدر القرار",
    publicLabel: "صدر القرار",
    tone: "brand",
    stage: 4,
    publicHint: "أصدرت اللجنة قرارها في شكواك. يمكنك الاطلاع على القرار ومسوّغاته أدناه.",
  },
  PENDING_IMPLEMENTATION: {
    label: "قيد التنفيذ",
    publicLabel: "قيد التنفيذ",
    tone: "warning",
    stage: 5,
    publicHint: "أُبلغ مقدم الخدمة بالقرار، ونتابع تنفيذه للإجراء المطلوب خلال المهلة المحددة.",
  },
  IMPLEMENTATION_REPORTED: {
    label: "تم الإبلاغ عن التنفيذ",
    publicLabel: "قيد التنفيذ",
    tone: "info",
    stage: 5,
    publicHint: "أُبلغ مقدم الخدمة بالقرار، ونتابع تنفيذه للإجراء المطلوب خلال المهلة المحددة.",
  },
  RESOLVED: {
    label: "تم التحقق من التنفيذ",
    publicLabel: "تمت المعالجة",
    tone: "success",
    stage: 6,
    publicHint: "تحققنا من تنفيذ مقدم الخدمة للقرار، وستُغلق الشكوى قريباً.",
  },
  CLOSED: {
    label: "مغلقة",
    publicLabel: "مغلقة",
    tone: "success",
    stage: 6,
    publicHint: "أُغلقت الشكوى بعد استكمال جميع الإجراءات.",
  },
  REJECTED: {
    label: "مرفوضة شكلاً",
    publicLabel: "مرفوضة",
    tone: "danger",
    stage: 6,
    publicHint: "تعذّر قبول الشكوى للسبب الموضح أدناه.",
  },
};

/** Stages shown in the visual journey (beneficiary-facing) */
export const JOURNEY_STAGES = [
  { stage: 1, label: "التقديم والفرز" },
  { stage: 2, label: "الدراسة" },
  { stage: 3, label: "اللجنة" },
  { stage: 4, label: "القرار" },
  { stage: 5, label: "التنفيذ" },
  { stage: 6, label: "الإغلاق" },
] as const;

export const OPEN_STATUSES: Status[] = STATUSES.filter((s) => s !== "CLOSED" && s !== "REJECTED");
export const FINAL_STATUSES: Status[] = ["CLOSED", "REJECTED"];

/** "SYSTEM" marks automatic transitions triggered by information-request events */
export type Actor = Role | "SYSTEM";

export type TransitionKey =
  | "T1_SUBMIT"
  | "T2_START_SCREENING"
  | "T3_REJECT"
  | "T4_ASSIGN"
  | "T6_START_INVESTIGATION"
  | "T7_AWAIT_CLARIFICATION"
  | "T8_CLARIFICATION_DONE"
  | "T9_SUBMIT_TO_COMMITTEE"
  | "T10_RETURN"
  | "T11_ISSUE_DECISION"
  | "T12_SEND_FOR_IMPLEMENTATION"
  | "T13_CLOSE_DISMISSED"
  | "T14_REPORT_IMPLEMENTATION"
  | "T15_REJECT_IMPLEMENTATION"
  | "T16_VERIFY_IMPLEMENTATION"
  | "T17_CLOSE_RESOLVED";

export interface TransitionDef {
  key: TransitionKey;
  from: Status[];
  to: Status;
  actor: Actor;
  label: string;
  /** whether the history entry is shown to the beneficiary */
  isPublic: boolean;
  reasonRequired?: boolean;
}

export const TRANSITIONS: TransitionDef[] = [
  { key: "T2_START_SCREENING", from: ["SUBMITTED"], to: "UNDER_REVIEW", actor: "ADMIN", label: "بدء الفرز", isPublic: true },
  { key: "T3_REJECT", from: ["UNDER_REVIEW"], to: "REJECTED", actor: "ADMIN", label: "رفض الشكوى شكلاً", isPublic: true, reasonRequired: true },
  { key: "T4_ASSIGN", from: ["UNDER_REVIEW"], to: "ASSIGNED", actor: "ADMIN", label: "إسناد الشكوى", isPublic: true },
  { key: "T6_START_INVESTIGATION", from: ["ASSIGNED"], to: "UNDER_INVESTIGATION", actor: "RESEARCHER", label: "بدء الدراسة", isPublic: false },
  { key: "T7_AWAIT_CLARIFICATION", from: ["UNDER_INVESTIGATION"], to: "AWAITING_CLARIFICATION", actor: "SYSTEM", label: "إرسال طلب إفادة", isPublic: false },
  { key: "T8_CLARIFICATION_DONE", from: ["AWAITING_CLARIFICATION"], to: "UNDER_INVESTIGATION", actor: "SYSTEM", label: "اكتمال الإفادات", isPublic: false },
  { key: "T9_SUBMIT_TO_COMMITTEE", from: ["UNDER_INVESTIGATION"], to: "COMMITTEE_REVIEW", actor: "RESEARCHER", label: "رفع الشكوى إلى اللجنة", isPublic: true },
  { key: "T10_RETURN", from: ["COMMITTEE_REVIEW"], to: "UNDER_INVESTIGATION", actor: "COMMITTEE_MEMBER", label: "إعادة للدراسة", isPublic: false, reasonRequired: true },
  { key: "T11_ISSUE_DECISION", from: ["COMMITTEE_REVIEW"], to: "DECISION_ISSUED", actor: "COMMITTEE_MEMBER", label: "إصدار القرار", isPublic: true },
  { key: "T12_SEND_FOR_IMPLEMENTATION", from: ["DECISION_ISSUED"], to: "PENDING_IMPLEMENTATION", actor: "ADMIN", label: "إحالة القرار للتنفيذ", isPublic: true },
  { key: "T13_CLOSE_DISMISSED", from: ["DECISION_ISSUED"], to: "CLOSED", actor: "ADMIN", label: "إغلاق الشكوى", isPublic: true },
  { key: "T14_REPORT_IMPLEMENTATION", from: ["PENDING_IMPLEMENTATION"], to: "IMPLEMENTATION_REPORTED", actor: "PROVIDER_REP", label: "الإبلاغ عن التنفيذ", isPublic: false },
  { key: "T15_REJECT_IMPLEMENTATION", from: ["IMPLEMENTATION_REPORTED"], to: "PENDING_IMPLEMENTATION", actor: "RESEARCHER", label: "رفض بلاغ التنفيذ", isPublic: false, reasonRequired: true },
  { key: "T16_VERIFY_IMPLEMENTATION", from: ["IMPLEMENTATION_REPORTED"], to: "RESOLVED", actor: "RESEARCHER", label: "التحقق من التنفيذ", isPublic: true },
  { key: "T17_CLOSE_RESOLVED", from: ["RESOLVED"], to: "CLOSED", actor: "ADMIN", label: "إغلاق الشكوى", isPublic: true },
];

/** Statuses during which the manager may reassign the researcher (T5, no status change) */
export const REASSIGNABLE: Status[] = ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"];

export function findTransition(key: TransitionKey): TransitionDef | undefined {
  return TRANSITIONS.find((t) => t.key === key);
}

export type CheckResult = { ok: true; def: TransitionDef } | { ok: false; error: string };

/** Validates that `actor` may apply transition `key` to a complaint currently in `from`. */
export function checkTransition(key: TransitionKey, from: string, actor: Actor): CheckResult {
  const def = findTransition(key);
  if (!def) return { ok: false, error: "إجراء غير معروف." };
  if (def.actor !== actor) return { ok: false, error: "ليست لديك صلاحية تنفيذ هذا الإجراء." };
  if (!def.from.includes(from as Status)) {
    const fromLabel = STATUS_META[from as Status]?.label ?? from;
    return {
      ok: false,
      error: `لا يمكن تغيير حالة الشكوى من «${fromLabel}» إلى «${STATUS_META[def.to].label}».`,
    };
  }
  return { ok: true, def };
}

/** Transitions available to a role from a given status (for building action panels). */
export function availableTransitions(from: string, actor: Actor): TransitionDef[] {
  return TRANSITIONS.filter((t) => t.actor === actor && t.from.includes(from as Status));
}

export const isFinal = (s: string) => FINAL_STATUSES.includes(s as Status);
export const statusLabel = (s: string) => STATUS_META[s as Status]?.label ?? s;
