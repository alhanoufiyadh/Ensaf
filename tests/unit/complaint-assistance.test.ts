import { describe, expect, it } from "vitest";
import { categorySuggestion, similarComplaintText } from "../../src/lib/complaint-assistance";
import { deadlineStatus } from "../../src/lib/deadline";

describe("complaint assistance", () => {
  const options = [{ id: 1, nameAr: "الفوترة والرسوم" }, { id: 2, nameAr: "انقطاع الخدمة" }];
  it("explains Arabic and English matches and abstains on ties", () => {
    expect(categorySuggestion("ظهرت رسوم جديدة في فاتورة هذا الشهر", options)?.matches).toContain("رسوم");
    expect(categorySuggestion("There was an internet outage every day", options)?.id).toBe(2);
    expect(categorySuggestion("There was an outage and a billing problem", options)).toBeUndefined();
  });
  it("only flags substantive textual overlap", () => {
    expect(similarComplaintText("فاتورة اشتراك الإنترنت المنزلي مكررة", "فاتورة اشتراك الإنترنت المنزلي مكررة هذا الشهر")).toBe(true);
    expect(similarComplaintText("فاتورة اشتراك الإنترنت المنزلي مكررة", "تأخر استرجاع قيمة الرحلة الملغاة")).toBe(false);
  });
  it("distinguishes upcoming and overdue deadlines without changing timestamps", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    expect(deadlineStatus(new Date("2026-12-18T16:00:00Z"), now).tone).toBe("warning");
    expect(deadlineStatus(new Date("2026-12-18T11:00:00Z"), now).text).toContain("تجاوز المهلة");
    expect(deadlineStatus(new Date("2026-12-22T12:00:00Z"), now).tone).toBe("info");
  });
});
