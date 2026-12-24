import "server-only";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/format";
import { COMMITTEE_SLA_DAYS, STUDY_SLA_DAYS } from "@/lib/constants";
import { assessRisk, type Risk } from "@/lib/risk";
import { nextStep } from "@/lib/next-step";
import { committeeState } from "@/server/services/committee";
import { OPEN_STATUSES } from "@/server/workflow/transitions";

type Bi = readonly [string, string];
export type Guidance = { next: Bi; risk: (Risk & { about: Bi }) | null };

/** Average days a party took to answer past information requests (needs at least MIN_HISTORY to be used). */
async function responseHistory(where: { targetType: string; providerId?: number | null; departmentId?: number | null }) {
  const rows = await db.infoRequest.findMany({ where: { ...where, status: "ANSWERED", respondedAt: { not: null } }, select: { createdAt: true, respondedAt: true }, take: 200 });
  const days = rows.map((r) => (r.respondedAt!.getTime() - r.createdAt.getTime()) / DAY_MS);
  return { n: days.length, avgDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null };
}

export async function complaintGuidance(role: "ADMIN" | "RESEARCHER" | "COMMITTEE_MEMBER", userId: number, complaintId: number, now = new Date()): Promise<Guidance> {
  const c = await db.complaint.findUnique({
    where: { id: complaintId },
    select: {
      status: true, researcherId: true, returnCount: true, implementationDueDate: true, submittedAt: true,
      infoRequests: { select: { status: true, dueDate: true, createdAt: true, targetType: true, providerId: true, departmentId: true } },
      assignments: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      history: { where: { toStatus: "COMMITTEE_REVIEW" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });
  if (!c) return { next: ["—", "—"], risk: null };
  const open = c.infoRequests.filter((r) => r.status === "OPEN");
  const overdue = open.filter((r) => r.dueDate < now).length;

  let risk: Guidance["risk"] = null;
  const researcherLoad = async () => {
    if (!c.researcherId) return null;
    const [mine, groups, researchers] = await Promise.all([
      db.complaint.count({ where: { researcherId: c.researcherId, status: { in: OPEN_STATUSES } } }),
      db.complaint.count({ where: { researcherId: { not: null }, status: { in: OPEN_STATUSES } } }),
      db.user.count({ where: { role: "RESEARCHER", isActive: true } }),
    ]);
    return { active: mine, average: researchers ? groups / researchers : 0 };
  };
  if (["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)) {
    const first = [...open].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
    if (first && first.targetType !== "BENEFICIARY") {
      const history = await responseHistory({ targetType: first.targetType, providerId: first.providerId, departmentId: first.departmentId });
      risk = { ...assessRisk({ startedAt: first.createdAt, dueAt: first.dueDate, now, history, researcher: await researcherLoad() }), about: ["مهلة أقرب طلب إفادة", "Nearest response-request deadline"] };
    } else {
      const start = c.assignments[0]?.createdAt ?? c.submittedAt;
      risk = { ...assessRisk({ startedAt: start, dueAt: new Date(start.getTime() + STUDY_SLA_DAYS * DAY_MS), now, researcher: await researcherLoad() }), about: ["الهدف الداخلي للدراسة", "Internal study target"] };
    }
  } else if (c.status === "COMMITTEE_REVIEW") {
    const start = c.history[0]?.createdAt ?? c.submittedAt;
    risk = { ...assessRisk({ startedAt: start, dueAt: new Date(start.getTime() + COMMITTEE_SLA_DAYS * DAY_MS), now }), about: ["مهلة قرار اللجنة الداخلية", "Internal committee decision target"] };
  } else if (c.status === "PENDING_IMPLEMENTATION" && c.implementationDueDate) {
    risk = { ...assessRisk({ startedAt: new Date(c.implementationDueDate.getTime() - 14 * DAY_MS), dueAt: c.implementationDueDate, now }), about: ["موعد تنفيذ القرار", "Implementation due date"] };
  }

  let declaration: string | null = null; let voted = false; let voting;
  if (role === "COMMITTEE_MEMBER" && c.status === "COMMITTEE_REVIEW") {
    const gov = await committeeState(complaintId);
    declaration = gov.statusOf(userId); voted = gov.counted.some((v) => v.memberId === userId); voting = gov.state;
  }
  const next = nextStep({
    role, status: c.status, overdueRequests: overdue, openRequests: open.length, answeredRequests: c.infoRequests.filter((r) => r.status === "ANSWERED").length,
    returned: c.returnCount > 0, risk: risk?.level, declaration, voted, voting,
  });
  return { next, risk };
}
