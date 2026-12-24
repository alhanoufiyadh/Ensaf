import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { SessionUser } from "@/server/auth/session";

const NEVER: Prisma.ComplaintWhereInput = { id: -1 };

/**
 * Object-level access: which complaints a user may see at all.
 * Every complaint query for a non-admin user is filtered by this clause.
 */
export function complaintScope(u: SessionUser): Prisma.ComplaintWhereInput {
  switch (u.role) {
    case "ADMIN":
      return {};
    case "BENEFICIARY":
      return { beneficiaryId: u.id };
    case "RESEARCHER":
      return { researcherId: u.id };
    case "COMMITTEE_MEMBER":
      return { OR: [{ status: "COMMITTEE_REVIEW" }, { decision: { isNot: null } }, { committeeReturns: { some: {} } }] };
    case "DEPARTMENT_REP":
      return u.departmentId ? { infoRequests: { some: { departmentId: u.departmentId } } } : NEVER;
    case "PROVIDER_REP":
      if (!u.providerId) return NEVER;
      return {
        providerId: u.providerId,
        OR: [
          { infoRequests: { some: { providerId: u.providerId } } },
          {
            status: { in: ["PENDING_IMPLEMENTATION", "IMPLEMENTATION_REPORTED", "RESOLVED", "CLOSED"] },
            decision: { outcome: { in: ["UPHELD", "PARTIALLY_UPHELD"] } },
          },
        ],
      };
  }
}

export async function canSeeComplaint(u: SessionUser, complaintId: number): Promise<boolean> {
  return (await db.complaint.count({ where: { AND: [{ id: complaintId }, complaintScope(u)] } })) === 1;
}

/**
 * Training governance rule: a committee member sees the substance of a case only after declaring no conflict of interest,
 * and never after recusing. Enforced here on the server for the case page, printouts and attachment downloads.
 */
export async function committeeBlocked(u: SessionUser, complaintId: number): Promise<"DECLARE" | "RECUSED" | null> {
  if (u.role !== "COMMITTEE_MEMBER") return null;
  const [d, c] = await Promise.all([
    db.committeeDeclaration.findUnique({ where: { complaintId_memberId: { complaintId, memberId: u.id } }, select: { status: true } }),
    db.complaint.findUnique({ where: { id: complaintId }, select: { status: true } }),
  ]);
  if (d?.status === "RECUSED") return "RECUSED";
  if (d?.status === "CLEAR") return null;
  return c?.status === "COMMITTEE_REVIEW" ? "DECLARE" : null; // issued or earlier cases without a declaration stay readable as history
}

/** Attachment-level access on top of complaint visibility (BR-DOC-05). */
export async function canDownloadAttachment(u: SessionUser, attachmentId: number) {
  const a = await db.attachment.findUnique({ where: { id: attachmentId }, include: { infoRequest: true } });
  if (!a) return null;
  if (!(await canSeeComplaint(u, a.complaintId))) return null;
  if (await committeeBlocked(u, a.complaintId)) return null;
  switch (u.role) {
    case "ADMIN":
    case "RESEARCHER":
    case "COMMITTEE_MEMBER":
      return a;
    case "BENEFICIARY":
      return a.context === "COMPLAINT" ? a : null;
    case "DEPARTMENT_REP":
      if (a.context === "COMPLAINT") return a;
      return a.infoRequest?.departmentId === u.departmentId ? a : null;
    case "PROVIDER_REP":
      if (a.context === "COMPLAINT" || a.context === "IMPLEMENTATION") return a;
      return a.infoRequest?.providerId === u.providerId ? a : null;
  }
}
