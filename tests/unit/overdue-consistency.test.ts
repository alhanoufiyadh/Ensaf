import { describe, expect, it } from "vitest";
import { calendarDaysUntil, dueText } from "@/lib/format";
import { deadlineStatus } from "@/lib/deadline";

// The dashboard label (dueText) and the detail-page badge (deadlineStatus) must always count the same days, in Riyadh calendar days.
const days = (s: string) => Number(s.match(/(\d+) days?/)?.[1] ?? (/يومان/.test(s) ? 2 : /يوم واحد/.test(s) ? 1 : (s.match(/(\d+) (أيام|يوماً)/)?.[1] ?? NaN)));
describe("overdue day count", () => {
  const due = new Date("2026-12-14T09:00:00+03:00");
  for (const [label, now] of [
    ["2 days 6 hours late", "2026-12-16T15:00:00+03:00"], ["2 days 23 hours late", "2026-12-17T08:00:00+03:00"],
    ["just after midnight, 3rd calendar day", "2026-12-17T00:10:00+03:00"], ["exactly 2 days late", "2026-12-16T09:00:00+03:00"], ["late the same evening of the 2nd day", "2026-12-16T23:59:00+03:00"],
  ] as const) {
    it(`${label}: both screens say the same number of days, in English and Arabic`, () => {
      const n = new Date(now);
      for (const loc of ["en", "ar"] as const) {
        const a = days(dueText(due, n, loc).text), b = days(deadlineStatus(due, n, loc).text);
        expect(a, `${loc} ${label}`).toBe(b);
        expect(a).toBe(Math.abs(calendarDaysUntil(due, n)));
      }
    });
  }
  it("is measured in Riyadh time, not UTC: 23:30 UTC is already the next Riyadh day", () => {
    expect(calendarDaysUntil(new Date("2026-12-14T20:00:00Z"), new Date("2026-12-14T21:30:00Z"))).toBe(-1);
  });
  it("due earlier today is overdue in hours on both screens", () => {
    const n = new Date("2026-12-14T15:00:00+03:00");
    expect(dueText(due, n, "en")).toEqual({ text: "Overdue by 6 hours", overdue: true });
    expect(deadlineStatus(due, n, "en").text).toBe("Overdue by 6 hours");
  });
});
