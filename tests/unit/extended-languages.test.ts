import { describe, expect, it } from "vitest";
import { SAMPLES } from "../fixtures/complaints";
import { detectLanguage } from "@/lib/translate/detect";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { EXTENDED_LANGS } from "@/lib/translate/languages";

describe("ten more languages: detection and direct analysis of the original text", () => {
  for (const code of EXTENDED_LANGS) {
    it(`${code}: detected and classified without any translation`, () => {
      const text = SAMPLES[code];
      expect(detectLanguage(text)?.code, "detected language").toBe(code);
      const a = analyzeComplaint(text);
      expect(a.sourceLang).toBe(code);
      expect(a.sector?.code, "sector").toBe("TELECOM");
      expect(a.category?.code, "category").toBe("BILLING");
      expect(a.subcategory?.code, "subcategory").toBe("BILLING_DUP");
      expect(a.completeness).toBeGreaterThanOrEqual(40);
    });
  }
});

describe("languages the detector does not know", () => {
  it("returns nothing for an unsupported script instead of guessing English, and still analyses with the shared keyword lists", () => {
    const ka = "ჩემი საჩივარი ორჯერ ჩამომაჭრეს თანხა და არავინ დამიბრუნა";
    expect(detectLanguage(ka)).toBeNull();
    expect(analyzeComplaint(ka).sourceLang).toBeNull();
  });
  it("keeps short or mixed text uncertain", () => {
    expect(detectLanguage("hello there my friend")?.confidence).toBe("low");
    expect(detectLanguage("اشتركت في باقة Sahab Fiber بسعر 199 SAR لكن الـ speed بطيء جداً")?.confidence).toBe("low");
  });
});
