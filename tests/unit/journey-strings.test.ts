import { describe, expect, it } from "vitest";
import { JOURNEY, JOURNEY_UI_KEYS } from "@/lib/assistant/journey-strings";
import { DICTIONARY } from "@/lib/assistant/dictionary";
import { STATUSES } from "@/server/workflow/transitions";
import { KEYS, flatten, inflate } from "@/lib/assistant/generated";
import { maskNames } from "@/lib/translate/explain";

describe("In your language strings", () => {
  for (const [lang, J] of Object.entries(JOURNEY)) {
    it(`${lang}: every interface line and all ${STATUSES.length} statuses have a meaning and a next step`, () => {
      for (const k of JOURNEY_UI_KEYS) expect(J[k]?.trim(), `${lang}.${k}`).toBeTruthy();
      for (const s of STATUSES) { const x = J.status[s]; expect(x?.label.trim() && x.meaning.trim() && x.next.trim(), `${lang}.${s}`).toBeTruthy(); }
    });
  }
  it("every language says that the Arabic or English text is the official one, in its own words", () => {
    const hints = new Set(Object.values(JOURNEY).map((j) => j.hint));
    expect(hints.size).toBe(Object.keys(JOURNEY).length);
  });
  it("the strings are part of the generated-language keys, so the other languages get them from the cached generation", () => {
    expect(KEYS).toContain("journey.status.SUBMITTED.label");
    expect(KEYS).toContain("journey.title");
    expect(inflate(flatten(DICTIONARY.en)).journey.status.REJECTED.next).toBe(JOURNEY.en.status.REJECTED.next);
  });
});

describe("masking names before an official request is sent out", () => {
  it("hides the full name and each part, and keeps the dates and amounts", () => {
    const m = maskNames("Dear Noura Al-Otaibi, send the invoice by 20 December 2026 (39 SAR). Noura", ["Noura Al-Otaibi"]);
    expect(m.text).not.toMatch(/Noura|Otaibi/);
    expect(m.text).toContain("20 December 2026");
    expect(m.text).toContain("39 SAR");
    expect(Object.values(m.map).length).toBeGreaterThan(1);
  });
});
