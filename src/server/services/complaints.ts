import "server-only";
import { monthRange, periodFrom } from "@/lib/period";
import type { Prisma } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { PAGE_SIZE } from "@/lib/constants";
import type { SessionUser } from "@/server/auth/session";
import { complaintScope } from "@/server/access";
import { sp1, type SP } from "@/lib/url";
import { DAY_MS } from "@/lib/format";

/** Next reference number ENS-YYYY-NNNNNN, atomic within the caller's transaction. */
export async function nextReferenceNo(tx: Tx, at = new Date()): Promise<string> {
  const year = at.getFullYear();
  const c = await tx.referenceCounter.upsert({ where: { year }, create: { year, value: 1 }, update: { value: { increment: 1 } } });
  return `ENS-${year}-${String(c.value).padStart(6, "0")}`;
}

export const listInclude = {
  provider: { select: { id: true, nameAr: true, nameEn: true } },
  category: { select: { id: true, nameAr: true, nameEn: true } },
  researcher: { select: { id: true, fullName: true, fullNameEn: true } },
  team: { select: { id: true, nameAr: true, nameEn: true } },
  beneficiary: { select: { id: true, fullName: true, fullNameEn: true, isVisitor: true } },
  infoRequests: { where: { status: "OPEN" }, select: { id: true, dueDate: true } },
} satisfies Prisma.ComplaintInclude;

export type ComplaintRow = Prisma.ComplaintGetPayload<{ include: typeof listInclude }>;

const SORTS: Record<string, keyof Prisma.ComplaintOrderByWithRelationInput> = {
  submitted: "submittedAt",
  updated: "updatedAt",
  status: "status",
  ref: "referenceNo",
};

/**
 * Search / filter / sort / paginate complaints visible to `user`.
 * Filters come from the URL: q, status, provider, category, team, researcher, sector, from, to, period, month, closedFrom, overdue (1 | requests | impl).
 */
export function complaintFilterWhere(user: SessionUser, sp: SP, extra: Prisma.ComplaintWhereInput = {}): Prisma.ComplaintWhereInput {
  const q = sp1(sp, "q")?.trim();
  const and: Prisma.ComplaintWhereInput[] = [complaintScope(user), extra];
  if (q) {
    and.push({
      OR: [
        { referenceNo: { contains: q.toUpperCase() } },
        { subject: { contains: q } },
        { subjectEn: { contains: q } },
        ...(user.role === "BENEFICIARY" || user.role === "PROVIDER_REP" || user.role === "DEPARTMENT_REP" ? [] : [{ beneficiary: { fullName: { contains: q } } }]),
      ],
    });
  }
  const status = sp1(sp, "status");
  if (status) and.push(status.includes(",") ? { status: { in: status.split(",") } } : { status });
  const num = (k: string) => (sp1(sp, k) ? Number(sp1(sp, k)) : undefined);
  if (num("provider")) and.push({ providerId: num("provider") });
  if (num("category")) and.push({ categoryId: num("category") });
  if (num("team")) and.push({ teamId: num("team") });
  if (num("researcher")) and.push({ researcherId: num("researcher") });
  const sector = sp1(sp, "sector");
  if (sector) and.push({ provider: { sector } });
  const closedFrom = sp1(sp, "closedFrom");
  if (closedFrom && !Number.isNaN(Date.parse(closedFrom))) and.push({ closedAt: { gte: new Date(closedFrom) } });
  const from = sp1(sp, "from");
  const to = sp1(sp, "to");
  if (from) and.push({ submittedAt: { gte: new Date(from) } });
  // period and month use the same cut-offs as the dashboard metrics that link here.
  const pf = periodFrom(sp1(sp, "period") ?? "all").from;
  if (pf) and.push({ submittedAt: { gte: pf } });
  const month = monthRange(sp1(sp, "month"));
  if (month) and.push({ submittedAt: { gte: month.start, lt: month.end } });
  if (to) and.push({ submittedAt: { lte: new Date(new Date(to).getTime() + DAY_MS - 1) } });
  if (sp1(sp, "rated") === "1") and.push({ satisfaction: { isNot: null } });
  const ids = sp1(sp, "ids");
  if (ids) and.push({ id: { in: ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100) } });
  // soon=N: an open response request or a pending implementation falls due within N days.
  const soon = Number(sp1(sp, "soon"));
  if (soon > 0 && soon <= 30) {
    const now = new Date(), end = new Date(now.getTime() + soon * DAY_MS);
    const reqs = { infoRequests: { some: { status: "OPEN", dueDate: { gte: now, lte: end } } } };
    const impl = { status: "PENDING_IMPLEMENTATION", implementationDueDate: { gte: now, lte: end } };
    const kind = sp1(sp, "soonKind");
    and.push(kind === "requests" ? reqs : kind === "impl" ? impl : { OR: [reqs, impl] });
  }
  const od = sp1(sp, "overdue");
  if (od === "requests") and.push({ infoRequests: { some: { status: "OPEN", dueDate: { lt: new Date() } } } });
  if (od === "impl") and.push({ status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: new Date() } });
  if (od === "1") {
    const now = new Date();
    and.push({ OR: [{ infoRequests: { some: { status: "OPEN", dueDate: { lt: now } } } }, { status: "PENDING_IMPLEMENTATION", implementationDueDate: { lt: now } }] });
  }
  return { AND: and };
}

/** Tab counts that follow the active filters (everything except the tab itself and paging). */
export function countByTabs(user: SessionUser, sp: SP, tabs: { where: Prisma.ComplaintWhereInput }[]) {
  return Promise.all(tabs.map((t) => db.complaint.count({ where: complaintFilterWhere(user, sp, t.where) })));
}

export async function listComplaints(user: SessionUser, sp: SP, extra: Prisma.ComplaintWhereInput = {}, pageSize = PAGE_SIZE) {
  const where = complaintFilterWhere(user, sp, extra);
  const sortKey = SORTS[sp1(sp, "sort") ?? ""] ?? "submittedAt";
  const dir = sp1(sp, "dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(sp1(sp, "page") ?? 1) || 1);
  const [total, rows] = await Promise.all([
    db.complaint.count({ where }),
    db.complaint.findMany({ where, include: listInclude, orderBy: [{ [sortKey]: dir }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { rows, total, page, pageSize, where };
}

/** Everything about one complaint, or null if the user may not see it. */
export async function getComplaintDetail(user: SessionUser, id: number) {
  if (!Number.isInteger(id) || id < 1) return null;
  return db.complaint.findFirst({
    where: { AND: [{ id }, complaintScope(user)] },
    include: {
      beneficiary: { select: { id: true, fullName: true, fullNameEn: true, email: true, mobile: true, identityType: true, identityNumber: true, isVisitor: true } },
      provider: true,
      category: true,
      team: true,
      researcher: { select: { id: true, fullName: true, fullNameEn: true, email: true } },
      attachments: { include: { uploadedBy: { select: { fullName: true, fullNameEn: true, role: true } } }, orderBy: { createdAt: "asc" } },
      history: { include: { actor: { select: { fullName: true, fullNameEn: true, role: true } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      infoRequests: {
        include: {
          department: true,
          provider: true,
          requestedBy: { select: { fullName: true, fullNameEn: true } },
          respondedBy: { select: { fullName: true, fullNameEn: true, jobTitle: true, jobTitleEn: true } },
          attachments: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
      notes: { include: { author: { select: { fullName: true, fullNameEn: true } } }, orderBy: { createdAt: "desc" } },
      investigationReport: { include: { researcher: { select: { fullName: true, fullNameEn: true } } } },
      committeeReturns: { include: { member: { select: { fullName: true, fullNameEn: true } } }, orderBy: { createdAt: "asc" } },
      decision: { include: { issuedBy: { select: { fullName: true, fullNameEn: true, jobTitle: true, jobTitleEn: true } } } },
      implementationReports: {
        include: { submittedBy: { select: { fullName: true, fullNameEn: true } }, reviewedBy: { select: { fullName: true, fullNameEn: true } }, attachments: true },
        orderBy: { createdAt: "asc" },
      },
      assignments: {
        include: { researcher: { select: { fullName: true, fullNameEn: true } }, previousResearcher: { select: { fullName: true, fullNameEn: true } }, assignedBy: { select: { fullName: true, fullNameEn: true } }, team: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}
export type ComplaintDetail = NonNullable<Awaited<ReturnType<typeof getComplaintDetail>>>;

export async function lookups() {
  const [providers, categories, teams, departments, researchers] = await Promise.all([
    db.serviceProvider.findMany({ where: { isActive: true }, orderBy: { nameAr: "asc" } }),
    db.complaintCategory.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    db.team.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    db.department.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    db.user.findMany({ where: { role: "RESEARCHER", isActive: true }, select: { id: true, fullName: true, fullNameEn: true, teamId: true }, orderBy: { fullName: "asc" } }),
  ]);
  return { providers, categories, teams, departments, researchers };
}
