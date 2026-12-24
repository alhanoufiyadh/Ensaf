import "server-only";
import type { Tx } from "@/lib/db";
import { audit } from "@/server/services/audit";
import { checkTransition, findTransition, type Actor, type Status, type TransitionKey } from "./transitions";
import { STATUS_EN } from "@/lib/i18n/labels";
import { bi } from "@/lib/i18n/messages";

export class DomainError extends Error {}

/** English counterpart of checkTransition's Arabic error (the transition table stays Arabic-only). */
function transitionErrorEn(key: TransitionKey, from: string, actor: Actor): string {
  const def = findTransition(key);
  if (!def) return "Unknown action.";
  if (def.actor !== actor) return "You do not have permission to do this.";
  const label = (s: string) => STATUS_EN[s as Status]?.label ?? s;
  return `The complaint cannot move from “${label(from)}” to “${label(def.to)}”.`;
}

/**
 * Applies a lifecycle transition inside the caller's transaction:
 * validates role + current status against the transition table, updates the
 * status with an optimistic check (no lost updates), writes the timeline
 * entry and the audit record. Callers add notifications in the same tx.
 */
export async function applyTransition(
  tx: Tx,
  opts: {
    complaintId: number;
    key: TransitionKey;
    actorRole: Actor;
    actorId: number;
    comment?: string | null;
    data?: Record<string, unknown>;
    ip?: string | null;
  },
) {
  const c = await tx.complaint.findUnique({ where: { id: opts.complaintId }, select: { status: true } });
  if (!c) throw new DomainError(bi("الشكوى غير موجودة.", "The complaint does not exist."));
  const check = checkTransition(opts.key, c.status, opts.actorRole);
  if (!check.ok) throw new DomainError(bi(check.error, transitionErrorEn(opts.key, c.status, opts.actorRole)));
  const def = check.def;
  if (def.reasonRequired && (!opts.comment || opts.comment.trim().length < 10)) {
    throw new DomainError(bi("يجب كتابة السبب (10 أحرف على الأقل).", "A reason is required (at least 10 characters)."));
  }
  const res = await tx.complaint.updateMany({
    where: { id: opts.complaintId, status: c.status },
    data: {
      status: def.to,
      ...(def.to === "CLOSED" || def.to === "REJECTED" ? { closedAt: new Date() } : {}),
      ...(opts.data ?? {}),
    },
  });
  if (res.count !== 1) throw new DomainError(bi("تغيّرت حالة الشكوى للتو من مستخدم آخر. حدّث الصفحة وحاول مجدداً.", "Another user just changed this complaint. Refresh the page and try again."));
  await tx.statusHistory.create({
    data: {
      complaintId: opts.complaintId,
      fromStatus: c.status,
      toStatus: def.to,
      actorId: opts.actorId,
      comment: opts.comment?.trim() || null,
      isPublic: def.isPublic,
    },
  });
  await audit(tx, {
    userId: opts.actorId,
    action: "STATUS_CHANGED",
    entityType: "Complaint",
    entityId: opts.complaintId,
    oldValue: { status: c.status },
    newValue: { status: def.to, transition: def.key },
    reason: opts.comment ?? null,
    ipAddress: opts.ip ?? null,
  });
  return { from: c.status, to: def.to };
}
