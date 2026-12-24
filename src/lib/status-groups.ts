import type { Prisma } from "@prisma/client";

/** Work-queue tabs for the complaints manager. Each maps to a status filter. */
export const ADMIN_TABS: { key: string; label: string; labelEn: string; where: Prisma.ComplaintWhereInput }[] = [
  { key: "screening", label: "بانتظار الفرز", labelEn: "Awaiting screening", where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } },
  { key: "study", label: "قيد الدراسة", labelEn: "Under study", where: { status: { in: ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"] } } },
  { key: "committee", label: "لدى اللجنة", labelEn: "With the committee", where: { status: "COMMITTEE_REVIEW" } },
  { key: "followup", label: "متابعة القرار", labelEn: "Decision follow-up", where: { status: { in: ["DECISION_ISSUED", "PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED"] } } },
  { key: "done", label: "مغلقة ومرفوضة", labelEn: "Closed and rejected", where: { status: { in: ["CLOSED", "REJECTED"] } } },
  { key: "all", label: "الكل", labelEn: "All", where: {} },
];
