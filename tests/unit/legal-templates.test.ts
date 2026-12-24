import { describe, expect, it } from "vitest";
import { LEGAL_TEMPLATES } from "@/lib/legal-guidance";

describe("legal opinion templates", () => {
  it("offers a neutral structure that states no conclusion", () => {
    const n = LEGAL_TEMPLATES.find((x) => x.key === "neutral")!;
    expect(n.conclusive).toBeFalsy();
    for (const text of n.text) expect(text).not.toMatch(/مقبولة\.|is admissible\./);
  });
  it("marks every template that states acceptance or rejection as conclusive, so the editor asks for confirmation", () => {
    for (const k of ["accept", "reject-jurisdiction", "reject-evidence"]) expect(LEGAL_TEMPLATES.find((x) => x.key === k)?.conclusive).toBe(true);
  });
});
