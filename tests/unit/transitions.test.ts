import { describe, expect, it } from "vitest";
import { STATUSES, TRANSITIONS, FINAL_STATUSES, REASSIGNABLE, checkTransition, availableTransitions, STATUS_META, JOURNEY_STAGES } from "@/server/workflow/transitions";

describe("transition table (BR-LC)", () => {
  it("every status is reachable from SUBMITTED", () => {
    const seen = new Set<string>(["SUBMITTED"]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const t of TRANSITIONS) if (t.from.some((f) => seen.has(f)) && !seen.has(t.to)) { seen.add(t.to); grew = true; }
    }
    expect([...seen].sort()).toEqual([...STATUSES].sort());
  });

  it("final statuses (CLOSED, REJECTED) have no outgoing transitions", () => {
    for (const s of FINAL_STATUSES) expect(TRANSITIONS.filter((t) => t.from.includes(s))).toHaveLength(0);
  });

  it("every non-final status has a way forward", () => {
    for (const s of STATUSES.filter((x) => !FINAL_STATUSES.includes(x))) expect(TRANSITIONS.some((t) => t.from.includes(s))).toBe(true);
  });

  it("each status has a label, a public label, a hint and a journey stage", () => {
    for (const s of STATUSES) {
      expect(STATUS_META[s].label).toBeTruthy();
      expect(STATUS_META[s].publicLabel).toBeTruthy();
      expect(STATUS_META[s].publicHint).toBeTruthy();
      expect(JOURNEY_STAGES.map((j) => j.stage)).toContain(STATUS_META[s].stage);
    }
  });

  it("rejection, committee return and implementation rejection require a reason", () => {
    const needs = TRANSITIONS.filter((t) => t.reasonRequired).map((t) => t.key).sort();
    expect(needs).toEqual(["T10_RETURN", "T15_REJECT_IMPLEMENTATION", "T3_REJECT"].sort());
  });

  it("only the committee issues decisions; only the provider reports implementation", () => {
    expect(TRANSITIONS.find((t) => t.key === "T11_ISSUE_DECISION")!.actor).toBe("COMMITTEE_MEMBER");
    expect(TRANSITIONS.find((t) => t.key === "T14_REPORT_IMPLEMENTATION")!.actor).toBe("PROVIDER_REP");
  });

  it("reassignment is only allowed during the study", () => {
    expect([...REASSIGNABLE].sort()).toEqual(["ASSIGNED", "AWAITING_CLARIFICATION", "UNDER_INVESTIGATION"]);
  });
});

describe("checkTransition", () => {
  it("accepts a valid transition", () => {
    expect(checkTransition("T2_START_SCREENING", "SUBMITTED", "ADMIN").ok).toBe(true);
  });
  it("rejects the wrong role with a permission message", () => {
    const r = checkTransition("T11_ISSUE_DECISION", "COMMITTEE_REVIEW", "RESEARCHER");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("صلاحية");
  });
  it("rejects the wrong current status with both status names in Arabic", () => {
    const r = checkTransition("T9_SUBMIT_TO_COMMITTEE", "ASSIGNED", "RESEARCHER");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/مسندة.*اللجنة/);
  });
  it("cannot skip the committee: DECISION_ISSUED is only reachable through T11", () => {
    expect(TRANSITIONS.filter((t) => t.to === "DECISION_ISSUED").map((t) => t.key)).toEqual(["T11_ISSUE_DECISION"]);
  });
  it("availableTransitions lists the admin's options after a decision", () => {
    expect(availableTransitions("DECISION_ISSUED", "ADMIN").map((t) => t.key).sort()).toEqual(["T12_SEND_FOR_IMPLEMENTATION", "T13_CLOSE_DISMISSED"]);
  });
});
