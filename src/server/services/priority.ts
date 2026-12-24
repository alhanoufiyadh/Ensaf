import "server-only";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/format";

/*
 * Researcher priority ordering (enhancement 6) — transparent points, NOT AI.
 *   +40 returned by the committee and not yet re-submitted
 *   +35 implementation report waiting for verification
 *   +30 information received, study can continue (status UNDER_INVESTIGATION and ≥1 answered request)
 *   +20 newly assigned, study not started
 *   +15 per overdue information request (max 2)
 *   +1  per day since submission (max 30)
 * Ties → older complaint first.
 */
export const PRIORITY_RULES = [
  { points: 40, label: "أعادتها اللجنة لاستكمال الدراسة", labelEn: "Returned by the committee for further study" },
  { points: 35, label: "بلاغ تنفيذ بانتظار التحقق", labelEn: "Implementation report awaiting verification" },
  { points: 30, label: "وردت إفادات ويمكن استكمال الدراسة", labelEn: "Responses received; the study can continue" },
  { points: 20, label: "مسندة حديثاً ولم تبدأ دراستها", labelEn: "Newly assigned; study not started" },
  { points: 15, label: "لكل طلب إفادة متأخر (حتى طلبين)", labelEn: "Per overdue response request (up to two)" },
  { points: 1, label: "لكل يوم منذ التقديم (حتى 30)", labelEn: "Per day since submission (up to 30)" },
];

/** A priority reason in both languages; `urgent` reasons show in red. */
export type PriorityReason = { ar: string; en: string; urgent: boolean };

const ACTIVE = ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION", "IMPLEMENTATION_REPORTED"];

export async function researcherQueue(researcherId: number) {
  const now = new Date();
  const rows = await db.complaint.findMany({
    where: { researcherId, status: { in: ACTIVE } },
    include: {
      provider: { select: { nameAr: true, nameEn: true } },
      category: { select: { nameAr: true, nameEn: true } },
      infoRequests: { select: { status: true, dueDate: true } },
      investigationReport: { select: { submittedAt: true } },
    },
  });
  return rows
    .map((c) => {
      const reasons: PriorityReason[] = [];
      let score = 0;
      if (c.returnCount > 0 && c.status !== "IMPLEMENTATION_REPORTED" && !c.investigationReport?.submittedAt) { score += 40; reasons.push({ ar: "أعادتها اللجنة", en: "Returned by committee", urgent: true }); }
      if (c.status === "IMPLEMENTATION_REPORTED") { score += 35; reasons.push({ ar: "تحقق من التنفيذ", en: "Verify implementation", urgent: false }); }
      if (c.status === "UNDER_INVESTIGATION" && c.infoRequests.some((r) => r.status === "ANSWERED")) { score += 30; reasons.push({ ar: "وردت الإفادات", en: "Responses received", urgent: false }); }
      if (c.status === "ASSIGNED") { score += 20; reasons.push({ ar: "لم تبدأ الدراسة", en: "Study not started", urgent: false }); }
      const overdue = c.infoRequests.filter((r) => r.status === "OPEN" && r.dueDate < now).length;
      if (overdue) { score += 15 * Math.min(overdue, 2); reasons.push(overdue === 1 ? { ar: "طلب إفادة متأخر", en: "Overdue request", urgent: true } : { ar: `${overdue} طلبات متأخرة`, en: `${overdue} overdue requests`, urgent: true }); }
      const age = Math.floor((now.getTime() - c.submittedAt.getTime()) / DAY_MS);
      score += Math.min(age, 30);
      const openReq = c.infoRequests.filter((r) => r.status === "OPEN").length;
      return { ...c, score, reasons, age, openReq, overdue };
    })
    .sort((a, b) => b.score - a.score || a.submittedAt.getTime() - b.submittedAt.getTime());
}
