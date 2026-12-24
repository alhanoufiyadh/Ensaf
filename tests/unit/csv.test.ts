import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("CSV export", () => {
  const out = toCsv(["a", "b"], [["نص عربي", 'قال "مرحباً", ثم'], ["=HYPERLINK(\"x\")", null]]);
  it("starts with a UTF-8 BOM for Excel", () => expect(out.charCodeAt(0)).toBe(0xfeff));
  it("quotes cells with commas/quotes and doubles quotes", () => expect(out).toContain('"قال ""مرحباً"", ثم"'));
  it("neutralises formula injection", () => expect(out).toContain(`"'=HYPERLINK(""x"")"`));
  it("uses CRLF rows", () => expect(out.split("\r\n")).toHaveLength(3));
});
