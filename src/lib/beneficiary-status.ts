import { STAGES, estimateCompletion, stageOfStatus } from "@/lib/sla";

export type WaitingOn = "you" | "provider" | "department" | "staff" | "none";

type Input = {
  status: string;
  submittedAt: Date;
  implementationDueDate: Date | null;
  history: { toStatus: string; createdAt: Date }[]; // public entries, oldest first
  infoRequests: { targetType: string }[]; // OPEN requests only
};

/**
 * Who the complaint is waiting on right now, when it last changed publicly, and the training-target estimate.
 * Derived only from the complaint's own records; the estimate follows the working-calendar rules in sla.ts.
 */
export function beneficiaryStatus(c: Input, now = new Date()) {
  const key = stageOfStatus(c.status);
  let started = c.submittedAt;
  let prev: string | null = null;
  for (const h of c.history) { const k = stageOfStatus(h.toStatus); if (k !== prev && k === key) started = h.createdAt; prev = k; }
  const est = key ? estimateCompletion({ status: c.status, stageStartedAt: started, implementationDueDate: c.implementationDueDate, now }) : null;
  const open = c.infoRequests;
  const waitingOn: WaitingOn = !key ? "none"
    : open.some((r) => r.targetType === "BENEFICIARY") ? "you"
    : open.some((r) => r.targetType === "PROVIDER") || key === "implementation" ? "provider"
    : open.some((r) => r.targetType === "DEPARTMENT") ? "department"
    : "staff";
  const stage = key ? STAGES.find((s) => s.key === key)! : null;
  return { waitingOn, lastUpdate: c.history.at(-1)?.createdAt ?? c.submittedAt, estimate: est?.date ?? null, late: !!est?.overdue, stageOwner: stage?.owner ?? null };
}
