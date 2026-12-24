import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidate, titleChecks } from "@/lib/translate/revalidate";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { saveHandoff, takeHandoff } from "@/lib/assistant/handoff";

const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다. 고객센터에 두 번 전화했지만 아무도 환불해 주지 않았습니다.";
const KO_T = "같은 요금이 두 번 청구되었습니다";

describe("warnings are recomputed from the edited translation", () => {
  const base = { srcText: KO, srcTitle: KO_T, target: "en" as const, lang: "ko" };
  const good = { text: "Sahab Telecom charged 39 SAR twice on December 15, 2026 for the same data plan. I called customer service twice, but nobody gave me a refund.", title: "The same fee was charged twice" };

  it("a faithful translation has no warnings", () => {
    const w = revalidate({ ...base, ...good });
    expect(w).toMatchObject({ n: [], names: [], refund: false, partial: false, tStray: [], tPartial: false, tShort: false });
  });
  it("a warning appears when an edit loses the amount and disappears when the person puts it back", () => {
    const broken = revalidate({ ...base, text: good.text.replace("39 SAR", "the fee"), title: good.title });
    expect(broken.n).toContain("39");
    const fixed = revalidate({ ...base, text: good.text, title: good.title });
    expect(fixed.n).toEqual([]);
  });
  it("the refund warning goes away once the request is written again", () => {
    const dropped = revalidate({ ...base, text: good.text.replace(/ nobody gave me a refund/, " nobody helped"), title: good.title });
    expect(dropped.refund).toBe(true);
    expect(revalidate({ ...base, text: dropped.refund ? good.text : "", title: good.title }).refund).toBe(false);
  });
  it("a company name that was changed is flagged, and clears when restored", () => {
    expect(revalidate({ ...base, text: good.text.replace("Sahab Telecom", "Cloud Phone"), title: good.title }).names).toContain("Sahab Telecom");
    expect(revalidate({ ...base, ...good }).names).toEqual([]);
  });
  it("an identifier that was masked and is missing from the edit is reported until it is added back", () => {
    const src = "Mi cédula 1012345678 y el cobro doble de 39 SAR por favor reembolso del servicio de internet de la empresa";
    const base2 = { srcText: src, srcTitle: "", target: "en" as const, lang: "es" };
    expect(revalidate({ ...base2, text: "My ID and the double charge of 39 SAR, please refund the internet service of the company" }).id).toContain("1012345678");
    expect(revalidate({ ...base2, text: "My ID 1012345678 and the double charge of 39 SAR, please refund the internet service of the company" }).id).toEqual([]);
  });
});

describe("title checks", () => {
  it("flags a Latin word that is not in the original title inside an Arabic title", () => {
    const r = titleChecks("خصم مزدوج للباقة", "خصم double للباقة cobrança", "ar");
    expect(r.stray.length).toBeGreaterThan(0);
  });
  it("flags a title that still contains another script", () => {
    expect(titleChecks("같은 요금이 두 번 청구되었습니다", "The same 요금 charged 두 번", "en").partial).toBe(true);
    expect(titleChecks("같은 요금이 두 번 청구되었습니다", "The same fee was charged twice", "en").partial).toBe(false);
  });
  it("allows a brand in Latin letters inside an Arabic title", () => {
    expect(titleChecks("Sahab Telecom duplicate charge", "خصم مكرر من Sahab Telecom", "ar")).toMatchObject({ partial: false });
  });
  it("flags a title that lost most of its words", () => {
    expect(titleChecks("Sahab Telecom charged me twice for the same data plan in December", "Charged", "en").short).toBe(true);
    expect(titleChecks("Short title", "Title", "en").short).toBe(false);
  });
  it("stays quiet for an empty title", () => {
    expect(titleChecks("x", "", "ar")).toEqual({ stray: [], partial: false, short: false });
  });
});

describe("the complaint form's own fields count as given", () => {
  const text = "خصموا مني مرتين قيمة الباقة ٣٩ ريال والنت ضعيف وكلمت خدمة العملاء ما ردوا علي وتضررت من ذلك كثيراً في عملي";
  it("without them the date and reference are asked for", () => {
    const codes = analyzeComplaint(text.replace(/من يوم الأحد/, "")).missing.map((m) => m.code);
    expect(codes).toContain("reference");
  });
  it("with the date and provider reference already entered they are not reported, and the score rises", () => {
    const a = analyzeComplaint(text);
    const b = analyzeComplaint(text, { known: { date: true, reference: true } });
    const codes = b.missing.map((m) => m.code);
    expect(codes).not.toContain("date");
    expect(codes).not.toContain("reference");
    expect(b.completeness).toBeGreaterThan(a.completeness);
    expect(b.category?.code).toBe(a.category?.code); // the classification is not affected
  });
});

describe("carrying the assistant text to the form", () => {
  const store = new Map<string, string>();
  beforeEach(() => { store.clear(); vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }); });
  afterEach(() => vi.unstubAllGlobals());
  it("is read once and then gone", () => {
    expect(saveHandoff("نص الشكوى الذي كتبته في المساعد")).toBe(true);
    expect(takeHandoff()).toBe("نص الشكوى الذي كتبته في المساعد");
    expect(takeHandoff()).toBeNull();
    expect(store.size).toBe(0);
  });
  it("expires after thirty minutes and is cleared when it does", () => {
    saveHandoff("text that is long enough to carry over to the complaint form");
    expect(takeHandoff(Date.now() + 31 * 60 * 1000)).toBeNull();
    expect(store.size).toBe(0);
  });
  it("is bounded in size and survives unavailable storage", () => {
    saveHandoff("x".repeat(9000));
    expect(takeHandoff()!.length).toBe(3000);
    vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
    expect(saveHandoff("abc")).toBe(false);
    expect(takeHandoff()).toBeNull();
  });
});
