import "server-only";
import { bi } from "@/lib/i18n/messages";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { DAY_MS } from "@/lib/format";
import { OPEN_STATUSES, STATUSES, STATUS_META, type Status } from "@/server/workflow/transitions";

/*
 * KPI definitions (documented in docs/kpi-definitions.md). All values are
 * computed from the database at request time; nothing is hard-coded.
 *
 *  total              complaints submitted in the period
 *  open               complaints in the period whose status is not CLOSED/REJECTED
 *  closed             complaints in the period with status CLOSED
 *  rejected           complaints in the period with status REJECTED
 *  resolutionRate     closed ÷ (total − rejected)            — share of accepted complaints closed
 *  avgResolutionDays  mean(closedAt − submittedAt) over CLOSED complaints in the period
 *  upheldRate         decisions UPHELD or PARTIALLY_UPHELD ÷ all decisions, for complaints submitted in the period
 *  overdueRequests    information requests OPEN with dueDate < now (one complaint can hold several)
 *  overdueRequestComplaints  distinct complaints holding at least one such request
 *  overdueImpl        complaints PENDING_IMPLEMENTATION with implementationDueDate < now
 *  awaitingScreening  complaints SUBMITTED or UNDER_REVIEW
 */

import { monthKey, type Period } from "@/lib/period";
export type { Period };

function periodWhere(p: Period): Prisma.ComplaintWhereInput {
  if (!p.from && !p.to) return {};
  return { submittedAt: { ...(p.from ? { gte: p.from } : {}), ...(p.to ? { lte: new Date(p.to.getTime() + DAY_MS - 1) } : {}) } };
}

async function avgResolutionDays(where: Prisma.ComplaintWhereInput): Promise<number | null> {
  const rows = await db.complaint.findMany({ where: { ...where, status: "CLOSED", closedAt: { not: null } }, select: { submittedAt: true, closedAt: true } });
  if (!rows.length) return null;
  const sum = rows.reduce((s, r) => s + (r.closedAt!.getTime() - r.submittedAt.getTime()), 0);
  return sum / rows.length / DAY_MS;
}

export async function getPublicStats() {
  const [total, closed, avgDays, decisions, upheld] = await Promise.all([
    db.complaint.count(),
    db.complaint.count({ where: { status: "CLOSED" } }),
    avgResolutionDays({}),
    db.decision.count(),
    db.decision.count({ where: { outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] } } }),
  ]);
  return { total, closed, avgDays, upheldRate: decisions ? (upheld / decisions) * 100 : null };
}

export async function getAdminDashboard(p: Period = {}) {
  const where = periodWhere(p);
  const now = new Date();
  const [total, byStatusRaw, byProviderRaw, byCategoryRaw, avgDays, decisions, upheld, overdueRequests, overdueRequestComplaints, overdueImpl, providers, categories] = await Promise.all([
    db.complaint.count({ where }),
    db.complaint.groupBy({ by: ["status"], where, _count: { _all: true } }),
    db.complaint.groupBy({ by: ["providerId"], where, _count: { _all: true } }),
    db.complaint.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
    avgResolutionDays(where),
    db.decision.count({ where: { complaint: where } }),
    db.decision.count({ where: { complaint: where, outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] } } }),
    db.infoRequest.count({ where: { status: "OPEN", dueDate: { lt: now } } }),
    db.complaint.count({ where: { infoRequests: { some: { status: "OPEN", dueDate: { lt: now } } } } }),
    db.complaint.count({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: now } } }),
    db.serviceProvider.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
    db.complaintCategory.findMany({ select: { id: true, nameAr: true, nameEn: true } }),
  ]);
  const count = (s: Status) => byStatusRaw.find((r) => r.status === s)?._count._all ?? 0;
  const closed = count("CLOSED");
  const rejected = count("REJECTED");
  const open = OPEN_STATUSES.reduce((s, st) => s + count(st), 0);
  const pName = new Map(providers.map((x) => [x.id, x]));
  const cName = new Map(categories.map((x) => [x.id, x]));
  return {
    total,
    open,
    closed,
    rejected,
    resolvedOrClosed: closed + count("RESOLVED"),
    awaitingScreening: count("SUBMITTED") + count("UNDER_REVIEW"),
    atCommittee: count("COMMITTEE_REVIEW"),
    resolutionRate: total - rejected > 0 ? (closed / (total - rejected)) * 100 : null,
    avgResolutionDays: avgDays,
    upheldRate: decisions ? (upheld / decisions) * 100 : null,
    decisions,
    overdueRequests,
    overdueRequestComplaints,
    overdueImpl,
    byStatus: STATUSES.map((s) => ({ status: s, label: STATUS_META[s].label, value: count(s) })),
    byProvider: byProviderRaw
      .map((r) => ({ id: r.providerId, label: pName.get(r.providerId)?.nameAr ?? "—", labelEn: pName.get(r.providerId)?.nameEn ?? null, value: r._count._all }))
      .sort((a, b) => b.value - a.value),
    byCategory: byCategoryRaw
      .map((r) => ({ id: r.categoryId, label: cName.get(r.categoryId)?.nameAr ?? "—", labelEn: cName.get(r.categoryId)?.nameEn ?? null, value: r._count._all }))
      .sort((a, b) => b.value - a.value),
  };
}

/** Complaints per month for the last `months` months (by submittedAt). */
export async function monthlyTrend(months = 6, locale: "ar" | "en" = "ar") {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const rows = await db.complaint.findMany({ where: { submittedAt: { gte: start } }, select: { submittedAt: true } });
  const fmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { month: "short" });
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const value = rows.filter((r) => r.submittedAt.getFullYear() === d.getFullYear() && r.submittedAt.getMonth() === d.getMonth()).length;
    return { label: fmt.format(d), value, month: monthKey(d) };
  });
}

/** Open workload per researcher: active cases, overdue requests, oldest case age. */
export async function researcherWorkload() {
  const now = new Date();
  const researchers = await db.user.findMany({
    where: { role: "RESEARCHER", isActive: true },
    include: {
      team: true,
      specializations: { include: { category: true } },
      complaintsAssigned: { where: { status: { in: OPEN_STATUSES } }, select: { id: true, status: true, submittedAt: true } },
      infoRequestsSent: { where: { status: "OPEN", dueDate: { lt: now } }, select: { id: true } },
    },
    orderBy: { fullName: "asc" },
  });
  const closedCounts = await db.complaint.groupBy({ by: ["researcherId"], where: { status: "CLOSED" }, _count: { _all: true } });
  return researchers.map((r) => {
    const active = r.complaintsAssigned;
    const oldest = active.reduce<Date | null>((m, c) => (!m || c.submittedAt < m ? c.submittedAt : m), null);
    return {
      id: r.id,
      name: r.fullName,
      nameEn: r.fullNameEn ?? r.fullName,
      team: r.team?.nameAr ?? "—",
      teamEn: r.team?.nameEn ?? r.team?.nameAr ?? "—",
      teamId: r.teamId,
      specializations: r.specializations.map((s) => s.category.nameAr),
      specializationsEn: r.specializations.map((s) => s.category.nameEn ?? s.category.nameAr),
      specializationIds: r.specializations.map((s) => s.categoryId),
      active: active.length,
      investigating: active.filter((c) => ["ASSIGNED", "UNDER_INVESTIGATION", "AWAITING_CLARIFICATION"].includes(c.status)).length,
      followUp: active.filter((c) => ["DECISION_ISSUED", "PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "COMMITTEE_REVIEW"].includes(c.status)).length,
      overdueRequests: r.infoRequestsSent.length,
      oldestDays: oldest ? Math.floor((now.getTime() - oldest.getTime()) / DAY_MS) : null,
      closed: closedCounts.find((c) => c.researcherId === r.id)?._count._all ?? 0,
    };
  });
}

/** Cases needing management attention, each with a documented reason. */
export async function attentionList(limit = 6, opts: { skipOverdue?: boolean } = {}) {
  const now = new Date();
  const twoDaysAgo = new Date(now.getTime() - 2 * DAY_MS);
  const soonEnd = new Date(now.getTime() + 2 * DAY_MS);
  const [screening, overdueReq, overdueImpl, waitingDecisionFollowUp, reportedImpl, soonReq, soonImpl] = await Promise.all([
    db.complaint.findMany({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } }, select: { id: true, referenceNo: true, subject: true, subjectEn: true, submittedAt: true, status: true }, orderBy: { submittedAt: "asc" }, take: limit }),
    db.infoRequest.findMany({ where: { status: "OPEN", dueDate: { lt: now } }, select: { dueDate: true, complaint: { select: { id: true, referenceNo: true, subject: true, subjectEn: true, status: true } } }, orderBy: { dueDate: "asc" }, take: limit }),
    db.complaint.findMany({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: now } }, select: { id: true, referenceNo: true, subject: true, subjectEn: true, implementationDueDate: true, status: true }, orderBy: { implementationDueDate: "asc" }, take: limit }),
    db.complaint.findMany({ where: { status: { in: ["DECISION_ISSUED", "RESOLVED"] } }, select: { id: true, referenceNo: true, subject: true, subjectEn: true, status: true, updatedAt: true }, orderBy: { updatedAt: "asc" }, take: limit }),
    db.complaint.count({ where: { status: "IMPLEMENTATION_REPORTED" } }),
    db.infoRequest.findMany({ where: { status: "OPEN", dueDate: { gte: now, lte: soonEnd } }, select: { dueDate: true, complaint: { select: { id: true, referenceNo: true, subject: true, subjectEn: true, status: true } } }, orderBy: { dueDate: "asc" }, take: limit }),
    db.complaint.findMany({ where: { status: "PENDING_IMPLEMENTATION", implementationDueDate: { gte: now, lte: soonEnd } }, select: { id: true, referenceNo: true, subject: true, subjectEn: true, implementationDueDate: true, status: true }, orderBy: { implementationDueDate: "asc" }, take: limit }),
  ]);
  type Item = { id: number; referenceNo: string; subject: string; subjectEn: string | null; status: string; reason: string; severity: "danger" | "warning" | "info"; since: Date; overdue?: boolean; rank?: number };
  const items: Item[] = [
    ...overdueImpl.map((c) => ({ ...c, reason: bi("تجاوز مقدم الخدمة مهلة تنفيذ القرار", "The provider missed the implementation deadline"), severity: "danger" as const, since: c.implementationDueDate!, overdue: true })),
    ...overdueReq.map((r) => ({ ...r.complaint, reason: bi("طلب إفادة متأخر عن موعد الرد", "A response request is past its due date"), severity: "danger" as const, since: r.dueDate, overdue: true })),
    ...screening.map((c) => ({ ...c, reason: c.status === "SUBMITTED" ? bi("وصلت ولم يبدأ فرزها ولم تُسند", "Received, screening not started, not assigned") : bi("قيد الفرز ولم تُسند إلى باحث", "Under screening, not yet assigned to a researcher"), severity: (c.submittedAt < twoDaysAgo ? "warning" : "info") as "warning" | "info", since: c.submittedAt, rank: 0 })),
    ...waitingDecisionFollowUp.map((c) => ({ ...c, reason: c.status === "DECISION_ISSUED" ? bi("قرار صادر بانتظار إحالته للتنفيذ أو الإغلاق", "Decision issued, waiting to be sent for implementation or closed") : bi("تم التحقق من التنفيذ وبانتظار الإغلاق", "Implementation verified, waiting to be closed"), severity: "info" as const, since: c.updatedAt })),
    ...soonReq.map((r) => ({ ...r.complaint, reason: bi("طلب إفادة يقترب موعده", "A response request is due soon"), severity: "warning" as const, since: r.dueDate, rank: 1 })),
    ...soonImpl.map((c) => ({ ...c, reason: bi("موعد تنفيذ القرار يقترب", "Implementation deadline is near"), severity: "warning" as const, since: c.implementationDueDate!, rank: 1 })),
  ];
  // Priority: unassigned first, then approaching deadlines, then decisions waiting; older first inside each group.
  items.sort((a, b) => (a.rank ?? 2) - (b.rank ?? 2) || a.since.getTime() - b.since.getTime());
  // de-duplicate by complaint, keep the most severe reason
  // `skipOverdue`: the dashboard already shows overdue requests and implementations in the early-warning card, so they are not repeated there.
  const seen = new Set<number>();
  return { items: items.filter((i) => !(opts.skipOverdue && i.overdue)).filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true))).slice(0, limit), reportedImpl };
}

/** Decision support for one complaint: provider and category patterns, beneficiary history. */
export async function decisionSupport(complaintId: number) {
  const c = await db.complaint.findUniqueOrThrow({ where: { id: complaintId }, select: { providerId: true, categoryId: true, beneficiaryId: true, submittedAt: true } });
  const yearAgo = new Date(c.submittedAt.getTime() - 365 * DAY_MS);
  const [providerTotal, providerSameCategory, providerDecisions, providerUpheld, beneficiaryPrev, similar, providerAll] = await Promise.all([
    db.complaint.count({ where: { providerId: c.providerId, submittedAt: { gte: yearAgo }, id: { not: complaintId } } }),
    db.complaint.count({ where: { providerId: c.providerId, categoryId: c.categoryId, submittedAt: { gte: yearAgo }, id: { not: complaintId } } }),
    db.decision.count({ where: { complaint: { providerId: c.providerId } } }),
    db.decision.count({ where: { complaint: { providerId: c.providerId }, outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] } } }),
    db.complaint.count({ where: { beneficiaryId: c.beneficiaryId, id: { not: complaintId } } }),
    db.complaint.findMany({
      where: { providerId: c.providerId, categoryId: c.categoryId, id: { not: complaintId }, decision: { isNot: null } },
      select: { id: true, referenceNo: true, subject: true, subjectEn: true, decision: { select: { outcome: true, issuedAt: true } } },
      orderBy: { submittedAt: "desc" },
      take: 4,
    }),
    db.complaint.groupBy({ by: ["providerId"], where: { submittedAt: { gte: yearAgo } }, _count: { _all: true } }),
  ]);
  const avgPerProvider = providerAll.length ? providerAll.reduce((s, r) => s + r._count._all, 0) / providerAll.length : 0;
  return {
    providerTotal,
    providerSameCategory,
    providerUpheldRate: providerDecisions ? (providerUpheld / providerDecisions) * 100 : null,
    providerDecisions,
    beneficiaryPrev,
    similar,
    avgPerProvider,
    recurring: providerSameCategory >= 3,
  };
}

/**
 * Provider performance for the reports page. Per provider, for complaints submitted in the period:
 *   complaints, decisions, upheldRate = (UPHELD+PARTIALLY_UPHELD)/decisions,
 *   avgResponseDays = mean(respondedAt − createdAt) over answered provider info requests,
 *   lateResponses = answered after dueDate, overdueImpl = PENDING_IMPLEMENTATION past due now.
 */
export async function providerPerformance(p: Period = {}) {
  const where = periodWhere(p);
  const now = new Date();
  const providers = await db.serviceProvider.findMany({ orderBy: { nameAr: "asc" } });
  const [complaints, requests] = await Promise.all([
    db.complaint.findMany({ where, select: { providerId: true, status: true, implementationDueDate: true, decision: { select: { outcome: true } } } }),
    db.infoRequest.findMany({ where: { targetType: "PROVIDER", complaint: where }, select: { providerId: true, status: true, createdAt: true, respondedAt: true, dueDate: true } }),
  ]);
  return providers
    .map((pr) => {
      const cs = complaints.filter((c) => c.providerId === pr.id);
      const ds = cs.filter((c) => c.decision);
      const upheld = ds.filter((c) => c.decision!.outcome !== "DISMISSED").length;
      const rs = requests.filter((r) => r.providerId === pr.id);
      const answered = rs.filter((r) => r.status === "ANSWERED" && r.respondedAt);
      return {
        id: pr.id,
        name: pr.nameAr,
        nameEn: pr.nameEn ?? pr.nameAr,
        sector: pr.sector,
        complaints: cs.length,
        decisions: ds.length,
        upheldRate: ds.length ? (upheld / ds.length) * 100 : null,
        requests: rs.length,
        avgResponseDays: answered.length ? answered.reduce((s, r) => s + (r.respondedAt!.getTime() - r.createdAt.getTime()), 0) / answered.length / DAY_MS : null,
        lateResponses: answered.filter((r) => r.respondedAt! > r.dueDate).length + rs.filter((r) => r.status === "OPEN" && r.dueDate < now).length,
        overdueImpl: cs.filter((c) => c.status === "PENDING_IMPLEMENTATION" && c.implementationDueDate && c.implementationDueDate < now).length,
      };
    })
    .sort((a, b) => b.complaints - a.complaints);
}

/** Decision outcome distribution for the period. */
export async function outcomeDistribution(p: Period = {}) {
  const rows = await db.decision.groupBy({ by: ["outcome"], where: { complaint: periodWhere(p) }, _count: { _all: true } });
  return rows;
}

/** Executive metrics for complaints submitted during the selected period. */
export async function executiveInsights(p: Period, now = new Date()) {
  const where = periodWhere(p);
  const duration = p.from ? now.getTime() - p.from.getTime() : null;
  const [requests, decisions, satisfaction, workload, previousVolume] = await Promise.all([
    db.infoRequest.findMany({ where: { complaint: where, OR: [{ status: "ANSWERED", respondedAt: { not: null } }, { status: "OPEN", dueDate: { lt: now } }] }, select: { dueDate: true, respondedAt: true } }),
    db.decision.findMany({ where: { outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] }, complaint: where }, select: { implementationReports: { where: { status: "VERIFIED" }, take: 1, select: { id: true } } } }),
    db.complaintSatisfaction.aggregate({ where: { complaint: where }, _avg: { rating: true }, _count: { _all: true } }),
    researcherWorkload(),
    duration && p.from ? db.complaint.count({ where: { submittedAt: { gte: new Date(p.from.getTime() - duration), lt: p.from } } }) : Promise.resolve(null),
  ]);
  const onTime = requests.filter((request) => request.respondedAt && request.respondedAt <= request.dueDate).length;
  const verified = decisions.filter((decision) => decision.implementationReports.length).length;
  return {
    requestSample: requests.length, requestSla: requests.length ? onTime / requests.length : null,
    implementationSample: decisions.length, implementationRate: decisions.length ? verified / decisions.length : null,
    satisfaction: satisfaction._avg.rating, satisfactionCount: satisfaction._count._all,
    previousVolume, workload: workload.sort((a, b) => b.active - a.active),
  };
}

const PIPELINE_TARGET_DAYS = 2 + 15 + 10 + 14 + 3; // sum of the internal stage targets in lib/sla.ts
const IMPLEMENTED = ["IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"];

/**
 * Management KPIs for exactly the complaints a report currently shows (`where` comes from the
 * report filters). Everything is counted from records; "on time" means closed within the sum of the
 * internal training stage targets, not a legal deadline.
 */
export async function reportKpis(where: Prisma.ComplaintWhereInput) {
  const rows = await db.complaint.findMany({
    where,
    select: {
      id: true, status: true, submittedAt: true, closedAt: true, providerId: true, categoryId: true, researcherId: true,
      decision: { select: { outcome: true } },
      satisfaction: { select: { rating: true } },
    },
  });
  const closed = rows.filter((c) => c.closedAt && c.status === "CLOSED");
  const days = (c: { submittedAt: Date; closedAt: Date | null }) => (c.closedAt!.getTime() - c.submittedAt.getTime()) / DAY_MS;
  const onTime = closed.filter((c) => days(c) <= PIPELINE_TARGET_DAYS).length;
  const rated = rows.filter((c) => c.satisfaction);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  const researchers = await db.user.findMany({ where: { role: "RESEARCHER" }, select: { id: true, fullName: true, fullNameEn: true } });
  const perResearcher = researchers.map((r) => {
    const mine = rows.filter((c) => c.researcherId === r.id);
    const done = mine.filter((c) => c.status === "CLOSED" && c.closedAt);
    return { id: r.id, name: r.fullName, nameEn: r.fullNameEn ?? r.fullName, assigned: mine.length, open: mine.filter((c) => !["CLOSED", "REJECTED"].includes(c.status)).length, closed: done.length, avgDays: avg(done.map(days)) };
  }).filter((r) => r.assigned > 0).sort((a, b) => b.assigned - a.assigned);

  const verifiedIds = new Set((await db.implementationReport.findMany({ where: { status: "VERIFIED", complaintId: { in: rows.map((r) => r.id) } }, select: { complaintId: true } })).map((r) => r.complaintId));
  const providers = await db.serviceProvider.findMany({ select: { id: true, nameAr: true, nameEn: true } });
  const perProvider = providers.map((p) => {
    const withDecision = rows.filter((c) => c.providerId === p.id && c.decision && c.decision.outcome !== "DISMISSED");
    const done = withDecision.filter((c) => IMPLEMENTED.includes(c.status)).length;
    return { id: p.id, name: p.nameAr, nameEn: p.nameEn ?? p.nameAr, binding: withDecision.length, implemented: done, verified: withDecision.filter((c) => verifiedIds.has(c.id)).length, rate: withDecision.length ? (done / withDecision.length) * 100 : null };
  }).filter((p) => p.binding > 0).sort((a, b) => b.binding - a.binding);

  const pairs = new Map<string, number>();
  rows.forEach((c) => pairs.set(`${c.providerId}:${c.categoryId}`, (pairs.get(`${c.providerId}:${c.categoryId}`) ?? 0) + 1));
  const recurring = [...pairs].filter(([, n]) => n >= 2).map(([k, n]) => { const [providerId, categoryId] = k.split(":").map(Number); return { providerId, categoryId, n }; }).sort((a, b) => b.n - a.n).slice(0, 6);

  const byMonth = new Map<string, number>();
  rows.forEach((c) => { const k = c.submittedAt.toISOString().slice(0, 7); byMonth.set(k, (byMonth.get(k) ?? 0) + 1); });
  const trend = [...byMonth].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([month, n]) => ({ month, n }));

  return {
    total: rows.length, closed: closed.length,
    avgResolutionDays: avg(closed.map(days)),
    onTimeRate: closed.length ? (onTime / closed.length) * 100 : null, onTime,
    targetDays: PIPELINE_TARGET_DAYS,
    satisfaction: avg(rated.map((c) => c.satisfaction!.rating)), satisfactionCount: rated.length,
    perResearcher, perProvider, recurring, providers, trend,
  };
}
