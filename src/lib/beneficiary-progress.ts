import type { Status } from "@/server/workflow/transitions";

/** Public stages group internal transitions without changing the workflow. */
export const beneficiaryStage: Record<Status, 0 | 1 | 2 | 3> = {
  SUBMITTED: 0,
  UNDER_REVIEW: 1,
  ASSIGNED: 1,
  UNDER_INVESTIGATION: 1,
  AWAITING_CLARIFICATION: 1,
  COMMITTEE_REVIEW: 1,
  DECISION_ISSUED: 2,
  PENDING_IMPLEMENTATION: 2,
  IMPLEMENTATION_REPORTED: 2,
  RESOLVED: 2,
  CLOSED: 3,
  REJECTED: 1,
};
