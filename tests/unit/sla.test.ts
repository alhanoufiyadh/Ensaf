import { describe, expect, it } from "vitest";
import { addTargetDays, estimateCompletion, isWorkingDay, stageOfStatus } from "@/lib/sla";

describe("working calendar and estimates", () => {
  it("rolls weekend dates to Sunday", () => {
    const thursday = new Date("2026-12-17T00:00:00Z");
    expect(thursday.getUTCDay()).toBe(4);
    expect(addTargetDays(thursday, 1).getUTCDay()).toBe(0); // Friday -> Sunday
    expect(isWorkingDay(new Date("2026-12-19T00:00:00Z"))).toBe(false); // Saturday
  });
  it("maps statuses to stages", () => {
    expect(stageOfStatus("UNDER_INVESTIGATION")).toBe("study");
    expect(stageOfStatus("CLOSED")).toBeNull();
  });
  it("adds all remaining stage targets and never lands in the past", () => {
    const now = new Date("2026-12-20T00:00:00Z");
    const e = estimateCompletion({ status: "SUBMITTED", stageStartedAt: new Date("2026-12-20T00:00:00Z"), now });
    expect(e.perStage.map((p) => p.key)).toEqual(["submission", "study", "committee", "implementation", "closure"]);
    expect(e.date!.getTime()).toBeGreaterThan(now.getTime() + 40 * 86400000);
    const late = estimateCompletion({ status: "COMMITTEE_REVIEW", stageStartedAt: new Date("2026-01-01T00:00:00Z"), now });
    expect(late.overdue).toBe(true);
    expect(late.date!.getTime()).toBeGreaterThan(now.getTime());
  });
});
