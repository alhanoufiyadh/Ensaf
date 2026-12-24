// Service-time targets and the working calendar used for estimates. These are the platform's
// internal TRAINING targets (see constants.ts), not Saudi regulatory deadlines. The calendar treats
// Friday and Saturday as the weekend and has no public holidays configured; add dates to
// HOLIDAYS (YYYY-MM-DD) to exclude them.
import { COMMITTEE_SLA_DAYS, DEFAULT_IMPLEMENTATION_DAYS, STUDY_SLA_DAYS } from "./constants";
import { DAY_MS } from "./format";

type Bi = readonly [string, string];
export const WEEKEND_DAYS = [5, 6]; // Friday, Saturday (getUTCDay)
export const HOLIDAYS: string[] = [];
export const SCREENING_DAYS = 2; // matches "two working days" shown to beneficiaries
export const VERIFY_DAYS = 3; // training assumption: checking implementation evidence

export type Stage = {
  key: "submission" | "study" | "committee" | "implementation" | "closure";
  days: number;
  owner: Bi;
  title: Bi;
  actions: Bi[];
  next: Bi;
};
export const STAGES: Stage[] = [
  { key: "submission", days: SCREENING_DAYS, owner: ["فريق إدارة الشكاوى", "Complaints management team"], title: ["التقديم والفرز", "Submission and screening"],
    actions: [["التحقق من اكتمال البيانات والمرفقات", "Check that details and attachments are complete"], ["التأكد من اختصاص المنصة بالشكوى", "Confirm the complaint is in scope"], ["إسناد الشكوى إلى باحث مختص", "Assign it to a specialist researcher"]],
    next: ["تُسند الشكوى إلى باحث وتبدأ الدراسة.", "The complaint is assigned and the study begins."] },
  { key: "study", days: STUDY_SLA_DAYS, owner: ["الباحث المختص", "The assigned researcher"], title: ["الدراسة", "Study"],
    actions: [["طلب إفادة مقدم الخدمة والإدارات المعنية", "Request responses from the provider and relevant departments"], ["مراجعة الأدلة والمرفقات", "Review evidence and attachments"], ["رفع النتائج والتوصية", "Submit findings and a recommendation"]],
    next: ["تُحال النتائج والتوصية إلى اللجنة.", "Findings and the recommendation go to the committee."] },
  { key: "committee", days: COMMITTEE_SLA_DAYS, owner: ["لجنة النظر في الشكاوى", "The review committee"], title: ["اللجنة والقرار", "Committee and decision"],
    actions: [["مراجعة نتائج الدراسة والرأي القانوني إن وُجد", "Review the study and any legal opinion"], ["التصويت على التوصية", "Vote on the recommendation"], ["إصدار قرار مسبّب", "Issue a reasoned decision"]],
    next: ["يُبلَّغ المستفيد وتُحال القرارات الملزمة للتنفيذ.", "The beneficiary is notified and binding decisions go to implementation."] },
  { key: "implementation", days: DEFAULT_IMPLEMENTATION_DAYS, owner: ["مقدم الخدمة", "The service provider"], title: ["التنفيذ", "Implementation"],
    actions: [["تنفيذ ما قرّرته اللجنة", "Carry out what the committee decided"], ["رفع تقرير تنفيذ مع الأدلة", "Submit an implementation report with evidence"]],
    next: ["يتحقق الباحث من أدلة التنفيذ.", "The researcher verifies the evidence."] },
  { key: "closure", days: VERIFY_DAYS, owner: ["الباحث وإدارة الشكاوى", "The researcher and complaints management"], title: ["التحقق والإغلاق", "Verification and closure"],
    actions: [["التحقق من أدلة التنفيذ", "Verify the implementation evidence"], ["إغلاق الشكوى وإشعار المستفيد", "Close the complaint and notify the beneficiary"]],
    next: ["تُغلق الشكوى ويمكنك تقييم الخدمة.", "The complaint is closed and you can rate the service."] },
];

export function stageOfStatus(status: string): Stage["key"] | null {
  if (["SUBMITTED", "UNDER_REVIEW"].includes(status)) return "submission";
  if (["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(status)) return "study";
  if (status === "COMMITTEE_REVIEW") return "committee";
  if (["DECISION_ISSUED", "PENDING_IMPLEMENTATION"].includes(status)) return "implementation";
  if (["IMPLEMENTATION_REPORTED", "RESOLVED"].includes(status)) return "closure";
  return null; // CLOSED, REJECTED
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
export const isWorkingDay = (d: Date) => !WEEKEND_DAYS.includes(d.getUTCDay()) && !HOLIDAYS.includes(iso(d));
/** Moves a date forward to the next working day (same day if it already is one). */
export function nextWorkingDay(d: Date): Date {
  let out = new Date(d.getTime());
  for (let i = 0; i < 14 && !isWorkingDay(out); i++) out = new Date(out.getTime() + DAY_MS);
  return out;
}
/** Adds calendar days, then rolls forward to a working day. */
export function addTargetDays(from: Date, days: number): Date {
  return nextWorkingDay(new Date(from.getTime() + days * DAY_MS));
}

/**
 * Estimated completion: the current stage ends at its real recorded due date when one exists
 * (implementation due date), otherwise at start + target; later stages add their full targets.
 */
export function estimateCompletion(opts: { status: string; stageStartedAt: Date; implementationDueDate?: Date | null; now?: Date }): { date: Date | null; perStage: { key: Stage["key"]; due: Date }[]; overdue: boolean } {
  const key = stageOfStatus(opts.status);
  if (!key) return { date: null, perStage: [], overdue: false };
  const now = opts.now ?? new Date();
  const from = STAGES.findIndex((s) => s.key === key);
  let cursor = opts.stageStartedAt;
  const perStage: { key: Stage["key"]; due: Date }[] = [];
  for (let i = from; i < STAGES.length; i++) {
    const s = STAGES[i];
    let due = addTargetDays(cursor, s.days);
    if (i === from && s.key === "implementation" && opts.implementationDueDate) due = opts.implementationDueDate;
    if (i === from && due < now) due = addTargetDays(now, 1); // the stage is already late: estimate from today, never in the past
    perStage.push({ key: s.key, due });
    cursor = due;
  }
  const first = addTargetDays(opts.stageStartedAt, STAGES[from].days);
  return { date: cursor, perStage, overdue: first < now };
}
