import "server-only";
import { db } from "@/lib/db";

export type TimelineEntry = { id: number; at: Date; action: string; actor: { fullName: string; fullNameEn: string | null; role: string } | null; reason: string | null; detail: string | null };
type Role = "ADMIN" | "RESEARCHER" | "COMMITTEE_MEMBER";

const BASE = ["ASSIGNED", "REASSIGNED", "COMMITTEE_RETURN", "DECISION_ISSUED", "IMPLEMENTATION_REPORTED", "IMPLEMENTATION_VERIFIED", "IMPLEMENTATION_REJECTED"];
const GOVERNANCE = ["COMMITTEE_DECLARATION", "COMMITTEE_RECUSED"];
const VOTES = ["VOTE_CAST", "VOTE_REMOVED"];

/**
 * Who did what, when and why, from the existing audit records. Individual votes are visible only to committee members
 * (as on the case page); the administrator also sees declarations and recusals; researchers see neither.
 */
export async function decisionTimeline(complaintId: number, role: Role): Promise<TimelineEntry[]> {
  const [decision, reports] = await Promise.all([
    db.decision.findUnique({ where: { complaintId }, select: { id: true } }),
    db.implementationReport.findMany({ where: { complaintId }, select: { id: true } }),
  ]);
  const actions = [...BASE, ...(role === "RESEARCHER" ? [] : GOVERNANCE), ...(role === "COMMITTEE_MEMBER" ? VOTES : [])];
  const rows = await db.auditLog.findMany({
    where: {
      action: { in: actions },
      OR: [
        { entityType: "Complaint", entityId: String(complaintId) },
        ...(decision ? [{ entityType: "Decision", entityId: String(decision.id) }] : []),
        ...(reports.length ? [{ entityType: "ImplementationReport", entityId: { in: reports.map((r) => String(r.id)) } }] : []),
      ],
    },
    include: { user: { select: { fullName: true, fullNameEn: true, role: true } } },
    orderBy: { id: "asc" },
    take: 80,
  });
  return rows.map((r) => {
    let detail: string | null = null;
    try { const v = r.newValue ? JSON.parse(r.newValue) : null; detail = v?.outcome ?? v?.status ?? v?.decisionNo ?? null; } catch { /* keep null */ }
    return { id: r.id, at: r.createdAt, action: r.action, actor: r.user, reason: r.reason, detail };
  });
}
