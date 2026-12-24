import { describe, expect, it } from "vitest";
import { sinceKind } from "@/lib/format";

describe("sinceKind", () => {
  const now = new Date("2026-12-19T10:00:00Z");
  it("calls a date that has not arrived a due date, never 'since'", () => {
    expect(sinceKind("2026-12-20T00:00:00Z", now)).toBe("due");
    expect(sinceKind(new Date("2026-12-19T10:00:01Z"), now)).toBe("due");
  });
  it("calls a date that has passed 'since'", () => {
    expect(sinceKind("2026-12-18T00:00:00Z", now)).toBe("since");
    expect(sinceKind(now, now)).toBe("since");
  });
});
