"use server";
// Committee votes: each member records one vote per case (and may change it) while the case is
// before the committee. Votes inform the decision; issuing the decision keeps its existing rules.
import { z } from "zod";
import { bi, V } from "@/lib/i18n/messages";
import { db } from "@/lib/db";
import { runAction, type ActionState } from "@/lib/action";
import { actionUser } from "@/server/auth/guards";
import { audit } from "@/server/services/audit";
import { clientIp } from "@/server/auth/session";
import { DomainError } from "@/server/workflow/engine";
import { OUTCOMES } from "@/lib/constants";
import { DECLARATION_STATUSES } from "@/lib/committee-rules";

const voteSchema = z.object({
  complaintId: z.coerce.number().int().positive(),
  outcome: z.enum(OUTCOMES, { error: V.choose("outcome") }),
  comment: z.string().trim().max(1000).optional(),
});

export async function castVoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("COMMITTEE_MEMBER");
    const v = voteSchema.parse({ complaintId: fd.get("complaintId"), outcome: fd.get("outcome"), comment: fd.get("comment") || undefined });
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      // Serialize the vote with status changes without editing the complaint timestamp.
      const eligible = await tx.$executeRaw`UPDATE "Complaint" SET "status" = "status"
        WHERE "id" = ${v.complaintId} AND "status" = 'COMMITTEE_REVIEW'`;
      if (eligible !== 1) throw new DomainError(bi("التصويت متاح فقط أثناء نظر اللجنة.", "Voting is only open while the case is before the committee."));
      const decl = await tx.committeeDeclaration.findUnique({ where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } } });
      if (!decl) throw new DomainError(bi("أقرّ أولاً بعدم وجود تعارض مصالح قبل التصويت.", "Declare that you have no conflict of interest before voting."));
      if (decl.status !== "CLEAR") throw new DomainError(bi("لقد تنحّيت عن هذه الشكوى ولا يمكنك التصويت.", "You recused yourself from this complaint and cannot vote."));
      const before = await tx.committeeVote.findUnique({ where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } } });
      await tx.committeeVote.upsert({
        where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } },
        create: { complaintId: v.complaintId, memberId: me.id, outcome: v.outcome, comment: v.comment ?? null },
        update: { outcome: v.outcome, comment: v.comment ?? null },
      });
      await audit(tx, { userId: me.id, action: "VOTE_CAST", entityType: "Complaint", entityId: v.complaintId, oldValue: before ? { outcome: before.outcome } : undefined, newValue: { outcome: v.outcome }, ipAddress: ip });
    });
    return { ok: true, message: bi("سُجّل صوتك.", "Your vote was recorded.") };
  });
}

const declSchema = z.object({
  complaintId: z.coerce.number().int().positive(),
  status: z.enum(DECLARATION_STATUSES, { error: bi("اختر الإقرار", "Select a declaration") }),
  note: z.string().trim().max(500).optional(),
});

/** Conflict-of-interest declaration (training rule). CLEAR once; RECUSED can be chosen at any time before the decision and is final. */
export async function declareConflictAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(fd, async () => {
    const me = await actionUser("COMMITTEE_MEMBER");
    const v = declSchema.parse({ complaintId: fd.get("complaintId"), status: fd.get("status"), note: fd.get("note") || undefined });
    if (v.status === "RECUSED" && (v.note?.length ?? 0) < 5) return { error: bi("اكتب سبب التنحي (5 أحرف على الأقل).", "Write the reason for recusal (at least 5 characters)."), fieldErrors: { note: bi("سبب التنحي مطلوب.", "A reason for recusal is required.") } };
    const ip = await clientIp();
    await db.$transaction(async (tx) => {
      const open = await tx.$executeRaw`UPDATE "Complaint" SET "status" = "status" WHERE "id" = ${v.complaintId} AND "status" = 'COMMITTEE_REVIEW'`;
      if (open !== 1) throw new DomainError(bi("الإقرار متاح فقط أثناء نظر اللجنة.", "Declarations are only possible while the case is before the committee."));
      const before = await tx.committeeDeclaration.findUnique({ where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } } });
      if (before?.status === "RECUSED") throw new DomainError(bi("التنحي نهائي ولا يمكن التراجع عنه.", "Recusal is final and cannot be undone."));
      if (before && v.status === "CLEAR") return; // already declared: nothing to change
      await tx.committeeDeclaration.upsert({
        where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } },
        create: { complaintId: v.complaintId, memberId: me.id, status: v.status, note: v.note ?? null },
        update: { status: v.status, note: v.note ?? null },
      });
      await audit(tx, { userId: me.id, action: v.status === "RECUSED" ? "COMMITTEE_RECUSED" : "COMMITTEE_DECLARATION", entityType: "Complaint", entityId: v.complaintId, oldValue: before ? { status: before.status } : undefined, newValue: { status: v.status }, reason: v.note ?? null, ipAddress: ip });
      if (v.status === "RECUSED") {
        const vote = await tx.committeeVote.findUnique({ where: { complaintId_memberId: { complaintId: v.complaintId, memberId: me.id } } });
        if (vote) {
          await tx.committeeVote.delete({ where: { id: vote.id } });
          await audit(tx, { userId: me.id, action: "VOTE_REMOVED", entityType: "Complaint", entityId: v.complaintId, oldValue: { outcome: vote.outcome }, reason: "RECUSAL", ipAddress: ip });
        }
      }
    });
    return v.status === "RECUSED"
      ? { ok: true, redirectTo: "/committee", message: bi("سُجّل تنحّيك عن هذه الشكوى.", "Your recusal was recorded.") }
      : { ok: true, message: bi("سُجّل إقرارك بعدم وجود تعارض مصالح.", "Your declaration was recorded.") };
  });
}
