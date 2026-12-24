import "server-only";
// Researcher work inbox: every active case assigned to the researcher, placed in one bucket by
// what it is waiting for, with the deadline that matters for that bucket (an open request's due
// date, or the internal study target counted from the latest assignment).
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/format";
import { REMINDER_LEAD_MS } from "@/lib/deadline";
import { STUDY_SLA_DAYS } from "@/lib/constants";

export type Bucket = "assigned" | "awaitingParty" | "awaitingBeneficiary" | "ready";
export const BUCKETS: { key: Bucket; title: [string, string]; hint: [string, string] }[] = [
  { key: "assigned", title: ["مسندة إليّ", "Assigned to me"], hint: ["لم تبدأ دراستها أو تحتاج متابعة منك.", "Study not started, or waiting for your next step."] },
  { key: "awaitingParty", title: ["بانتظار رد مقدم الخدمة أو إدارة", "Awaiting the provider or a department"], hint: ["أُرسل طلب إفادة ولم يرد بعد.", "A response request was sent and is not answered yet."] },
  { key: "awaitingBeneficiary", title: ["بانتظار معلومات من المستفيد", "Awaiting the beneficiary"], hint: ["طُلبت معلومات أو مستندات إضافية من المستفيد.", "More information or documents were requested from the beneficiary."] },
  { key: "ready", title: ["جاهزة لرفع التوصية", "Ready for a recommendation"], hint: ["اكتملت الإفادات؛ يمكن رفع النتائج إلى اللجنة.", "Responses are in; the findings can go to the committee."] },
];

const ACTIVE = ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION", "IMPLEMENTATION_REPORTED"];

export type InboxFilters = { q?: string; sector?: string; provider?: number; status?: string; overdue?: boolean };

export async function researcherInbox(researcherId: number, f: InboxFilters = {}, now = new Date()) {
  const rows = await db.complaint.findMany({
    where: {
      researcherId,
      status: f.status && ACTIVE.includes(f.status) ? f.status : { in: ACTIVE },
      ...(f.provider ? { providerId: f.provider } : {}),
      ...(f.sector ? { provider: { sector: f.sector } } : {}),
      ...(f.q ? { OR: [{ referenceNo: { contains: f.q.toUpperCase() } }, { subject: { contains: f.q } }, { subjectEn: { contains: f.q } }] } : {}),
    },
    include: {
      provider: { select: { id: true, nameAr: true, nameEn: true, sector: true } },
      category: { select: { nameAr: true, nameEn: true } },
      infoRequests: { where: { status: { in: ["OPEN", "ANSWERED"] } }, select: { status: true, targetType: true, dueDate: true } },
      assignments: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      investigationReport: { select: { findings: true, submittedAt: true } },
    },
  });
  const items = rows.map((c) => {
    const open = c.infoRequests.filter((r) => r.status === "OPEN");
    const fromBeneficiary = open.filter((r) => r.targetType === "BENEFICIARY");
    const fromParties = open.filter((r) => r.targetType !== "BENEFICIARY");
    const answered = c.infoRequests.some((r) => r.status === "ANSWERED");
    const assignedAt = c.assignments[0]?.createdAt ?? c.submittedAt;
    const studyDue = new Date(assignedAt.getTime() + STUDY_SLA_DAYS * DAY_MS);
    let bucket: Bucket = "assigned";
    let due = studyDue;
    let dueKind: "study" | "request" = "study";
    if (fromParties.length) {
      bucket = "awaitingParty";
      due = new Date(Math.min(...fromParties.map((r) => r.dueDate.getTime())));
      dueKind = "request";
    } else if (fromBeneficiary.length) {
      bucket = "awaitingBeneficiary";
      due = new Date(Math.min(...fromBeneficiary.map((r) => r.dueDate.getTime())));
      dueKind = "request";
    } else if (c.status === "UNDER_INVESTIGATION" && (answered || c.investigationReport?.findings)) {
      bucket = "ready";
    }
    const overdue = due < now;
    const dueSoon = !overdue && due.getTime() - now.getTime() <= REMINDER_LEAD_MS;
    return { id: c.id, referenceNo: c.referenceNo, subject: c.subject, subjectEn: c.subjectEn, status: c.status, provider: c.provider, category: c.category, bucket, due, dueKind, overdue, dueSoon };
  });
  const filtered = f.overdue ? items.filter((i) => i.overdue) : items;
  filtered.sort((a, b) => a.due.getTime() - b.due.getTime());
  return filtered;
}

export async function researcherKpis(researcherId: number, now = new Date()) {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [open, closedThisMonth, inbox, committee] = await Promise.all([
    db.complaint.count({ where: { researcherId, status: { notIn: ["CLOSED", "REJECTED"] } } }),
    db.complaint.count({ where: { researcherId, status: "CLOSED", closedAt: { gte: monthStart } } }),
    researcherInbox(researcherId, {}, now),
    db.complaint.count({ where: { researcherId, status: "COMMITTEE_REVIEW" } }),
  ]);
  // Every open case is in exactly one group: needs me, waiting on someone else, with the committee,
  // or already past the committee (decision, implementation).
  const needsMe = inbox.filter((i) => i.bucket === "assigned" || i.bucket === "ready").length;
  const waiting = inbox.length - needsMe;
  const breakdown = { needsMe, waiting, committee, later: Math.max(0, open - inbox.length - committee) };
  return { breakdown, open, overdue: inbox.filter((i) => i.overdue).length, closedThisMonth, monthStart };
}
