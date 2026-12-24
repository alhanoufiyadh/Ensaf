import { describe, expect, it } from "vitest";
import { votingState } from "@/lib/committee-rules";
import { assessRisk, MIN_HISTORY } from "@/lib/risk";
import { nextStep } from "@/lib/next-step";
import { parseConfirmed, PATTERN_ALERT } from "@/lib/systemic";
import { parseThresholds } from "@/lib/early-warning-config";
import { sectorReturnPath, newComplaintPath } from "@/lib/complaint-sector";
import { localReturnPath } from "@/lib/local-return";

const v = (...o: string[]) => o.map((outcome) => ({ outcome }));
describe("committee voting rules (training)", () => {
  it("default quorum is three non-recused members", () => expect(parseThresholds(null).committeeQuorum).toBe(3));
  it("waits for the quorum", () => expect(votingState({ quorum: 3, activeMembers: 3, recused: 0, votes: v("UPHELD", "UPHELD") })).toMatchObject({ state: "need_votes", cast: 2, needed: 3 }));
  it("2 of 3 is a majority", () => expect(votingState({ quorum: 3, activeMembers: 3, recused: 0, votes: v("UPHELD", "DISMISSED", "UPHELD") })).toMatchObject({ state: "ready", majority: "UPHELD" }));
  it("1-1-1 has no majority", () => expect(votingState({ quorum: 3, activeMembers: 3, recused: 0, votes: v("UPHELD", "DISMISSED", "PARTIALLY_UPHELD") }).state).toBe("tie"));
  it("an even split is a tie, exactly half is not a majority", () => expect(votingState({ quorum: 2, activeMembers: 4, recused: 0, votes: v("UPHELD", "DISMISSED") }).state).toBe("tie"));
  it("a unanimous quorum of one works when configured", () => expect(votingState({ quorum: 1, activeMembers: 3, recused: 0, votes: v("DISMISSED") })).toMatchObject({ state: "ready", majority: "DISMISSED" }));
  it("recusals that leave too few eligible members make the quorum unreachable", () => expect(votingState({ quorum: 3, activeMembers: 3, recused: 1, votes: v("UPHELD", "UPHELD") }).state).toBe("unreachable"));
  it("no votes, no decision", () => expect(votingState({ quorum: 3, activeMembers: 3, recused: 0, votes: [] }).state).toBe("need_votes"));
});

describe("SLA breach risk (rule-based)", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const d = (days: number) => new Date(now.getTime() + days * 86_400_000);
  it("past due is high and says by how much", () => { const r = assessRisk({ startedAt: d(-10), dueAt: d(-2), now }); expect(r.level).toBe("high"); expect(r.factors[0][1]).toContain("2 day"); });
  it("plenty of time with no slow history is low", () => expect(assessRisk({ startedAt: d(-1), dueAt: d(10), now, history: { n: 8, avgDays: 3 } }).level).toBe("low"));
  it("a provider that usually takes longer than what is left raises the risk", () => { const r = assessRisk({ startedAt: d(-3), dueAt: d(3), now, history: { n: 6, avgDays: 5 } }); expect(r.level).toBe("medium"); expect(r.factors.some((f) => f[1].includes("longer than what is left"))).toBe(true); });
  it("too little history is stated and not used", () => { const r = assessRisk({ startedAt: d(-3), dueAt: d(3), now, history: { n: MIN_HISTORY - 1, avgDays: 20 } }); expect(r.limited).toBe(true); expect(r.level).toBe("low"); expect(r.factors.some((f) => f[1].includes("Not enough history"))).toBe(true); });
  it("a heavy researcher load adds a factor", () => expect(assessRisk({ startedAt: d(-5), dueAt: d(1), now, researcher: { active: 9, average: 4 } }).score).toBeGreaterThanOrEqual(3));
  it("a normal load does not", () => expect(assessRisk({ startedAt: d(-1), dueAt: d(10), now, researcher: { active: 4, average: 4 } }).level).toBe("low"));
});

describe("next step per role", () => {
  it("manager: unassigned complaint", () => expect(nextStep({ role: "ADMIN", status: "UNDER_REVIEW" })[1]).toContain("Assign"));
  it("manager: high risk suggests reassigning", () => expect(nextStep({ role: "ADMIN", status: "UNDER_INVESTIGATION", risk: "high" })[1]).toContain("reassign"));
  it("researcher: responses in, none open", () => expect(nextStep({ role: "RESEARCHER", status: "UNDER_INVESTIGATION", answeredRequests: 2, openRequests: 0 })[1]).toContain("submit to the committee"));
  it("committee: must declare, then vote, then follow the voting state", () => {
    expect(nextStep({ role: "COMMITTEE_MEMBER", status: "COMMITTEE_REVIEW", declaration: null })[1]).toContain("Declare");
    expect(nextStep({ role: "COMMITTEE_MEMBER", status: "COMMITTEE_REVIEW", declaration: "CLEAR", voted: false })[1]).toContain("cast your vote");
    expect(nextStep({ role: "COMMITTEE_MEMBER", status: "COMMITTEE_REVIEW", declaration: "CLEAR", voted: true, voting: votingState({ quorum: 3, activeMembers: 3, recused: 0, votes: v("UPHELD") }) })[1]).toContain("2 more vote");
    expect(nextStep({ role: "COMMITTEE_MEMBER", status: "COMMITTEE_REVIEW", declaration: "RECUSED" })[1]).toContain("recused");
  });
});

describe("pattern vs confirmed, and the hand-off return path", () => {
  it("only pattern alerts can be confirmed", () => { expect(PATTERN_ALERT.test("recurring-22:23")).toBe(true); expect(PATTERN_ALERT.test("spike-4")).toBe(true); expect(PATTERN_ALERT.test("req-late")).toBe(false); });
  it("bad stored JSON is ignored", () => { expect(parseConfirmed("{oops")).toEqual({}); expect(parseConfirmed("[1]")).toEqual({}); });
  it("login may return to the complaint form and nowhere else new", () => {
    expect(sectorReturnPath(newComplaintPath)).toBe(newComplaintPath);
    expect(sectorReturnPath("/admin")).toBeUndefined();
    expect(localReturnPath("//evil.example")).toBeNull();
  });
});
