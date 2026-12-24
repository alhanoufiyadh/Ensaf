import { describe, expect, it } from "vitest";
import { analyzeComplaint } from "@/lib/assistant/analyze";

describe("Ensaf assistant (rule-based)", () => {
  it("handles Saudi colloquial telecom billing", () => {
    const a = analyzeComplaint("خصموا مني مرتين فلوسي الباقة ٣٩ ريال وما رد علي احد في خدمة العملاء من يوم الخميس، رقم البلاغ 4455667");
    expect(a.category?.code).toBe("BILLING");
    expect(a.subcategory?.en).toBe("Duplicate charge");
    expect(a.sector?.code).toBe("TELECOM");
    expect(a.reasons.length).toBeGreaterThan(1);
  });
  it("handles English outage in a utility", () => {
    const a = analyzeComplaint("There has been no power since yesterday morning and the electricity company has not answered my calls. I reported it, ticket INC-88123.");
    expect(a.language).toBe("en");
    expect(a.sector?.code).toBe("ENERGY");
    expect(a.category?.code).toBe("OUTAGE");
    expect(a.missing.find((m) => m.key === "date")).toBeUndefined();
  });
  it("recognises amounts and numbers written with Arabic-Indic or Western digits", () => {
    const base = "خصموا مني مرتين قيمة الباقة {n} ريال من رصيدي وكلمت خدمة العملاء ما ردوا علي من يوم الأحد";
    for (const n of ["٣٩", "39", "۳۹"]) {
      const a = analyzeComplaint(base.replace("{n}", n) + ".");
      expect(a.category?.code).toBe("BILLING");
      expect(a.missing.find((m) => m.key === "amount")).toBeUndefined();
    }
    expect(analyzeComplaint("الفاتورة فيها خصم مكرر وفلوسي ما رجعت من يوم الأحد وتواصلت معهم.").missing.find((m) => m.key === "amount")).toBeDefined();
    expect(analyzeComplaint("هويتي ١٠١٢٣٤٥٦٧٨ وطلبي لم يصل منذ أسبوعين وأريد الاسترجاع").sensitive.map((s) => s.kind)).toContain("national-id");
  });
  it("does not read a support ticket number as a transport complaint", () => {
    expect(analyzeComplaint("خُصم مني 39 ريالاً مرتين ورقم التذكرة TKT-884213 واتصلت بخدمة العملاء").sector?.code).not.toBe("TRANSPORT");
    expect(analyzeComplaint("Sahab Telecom charged me 39 SAR twice and my ticket number is TKT-884213.").sector?.code).not.toBe("TRANSPORT");
    expect(analyzeComplaint("My flight ticket was cancelled and the airline has not refunded me.").sector?.code).toBe("TRANSPORT");
  });
  it("flags missing information and a low score for a vague complaint", () => {
    const a = analyzeComplaint("الخدمة سيئة جدا ابي حل");
    expect(a.completeness).toBeLessThan(60);
    expect(a.missing.length).toBeGreaterThan(2);
  });
  it("warns about sensitive data and never echoes it back", () => {
    const a = analyzeComplaint("هويتي 1234567890 وبطاقتي 4111 1111 1111 1111 وكلمة المرور: abc12345 والجوال 0551234567");
    expect(a.sensitive.map((s) => s.kind).sort()).toEqual(["card", "national-id", "password", "phone"].sort());
    expect(JSON.stringify(a)).not.toContain("1234567890");
    expect(JSON.stringify(a)).not.toContain("abc12345");
  });
  it("returns nothing for text that is too short and does not guess on ties", () => {
    expect(analyzeComplaint("مرحبا").empty).toBe(true);
    expect(analyzeComplaint("ok ok ok ok ok ok ok").category).toBeNull();
  });
});
