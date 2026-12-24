import { describe, expect, it } from "vitest";
import { complaintSchema, registerSchema, passwordSchema, infoRequestSchema, decisionSchema, mobileSchema } from "@/lib/validation";

const day = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const okComplaint = { providerId: "1", categoryId: "2", subject: "خصم مبلغ اشتراك مرتين", description: "تم خصم قيمة الاشتراك الشهري مرتين من بطاقتي ولم يُرد المبلغ.", incidentDate: iso(new Date(Date.now() - 5 * day)), declaration: "on" };
const errs = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => (r.success ? [] : r.error!.issues.map((i) => String(i.path[0])));

describe("complaint form (FR-BEN-01)", () => {
  it("accepts a complete complaint", () => expect(complaintSchema.safeParse(okComplaint).success).toBe(true));
  it("rejects a future incident date", () => expect(errs(complaintSchema.safeParse({ ...okComplaint, incidentDate: iso(new Date(Date.now() + 3 * day)) }))).toContain("incidentDate"));
  it("rejects incidents older than one year", () => expect(errs(complaintSchema.safeParse({ ...okComplaint, incidentDate: iso(new Date(Date.now() - 400 * day)) }))).toContain("incidentDate"));
  it("requires the declaration", () => expect(errs(complaintSchema.safeParse({ ...okComplaint, declaration: undefined }))).toContain("declaration"));
  it("enforces minimum lengths", () => {
    const e = errs(complaintSchema.safeParse({ ...okComplaint, subject: "قصير", description: "قصير" }));
    expect(e).toEqual(expect.arrayContaining(["subject", "description"]));
  });
});

describe("registration (FR-AUTH-01)", () => {
  const base = { fullName: "مستفيد تجريبي", identityType: "NATIONAL_ID", identityNumber: "1012345678", mobile: "0551234567", email: "Test@Example.test", password: "Secret123", confirmPassword: "Secret123", terms: "on" };
  it("accepts a valid national ID and lower-cases the email", () => {
    const r = registerSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("test@example.test");
  });
  it("national ID must start with 1, iqama with 2", () => {
    expect(errs(registerSchema.safeParse({ ...base, identityNumber: "2012345678" }))).toContain("identityNumber");
    expect(registerSchema.safeParse({ ...base, identityType: "IQAMA", identityNumber: "2012345678" }).success).toBe(true);
  });
  it("passport accepts 6–12 latin letters/digits", () => {
    expect(registerSchema.safeParse({ ...base, identityType: "PASSPORT", identityNumber: "N1234567" }).success).toBe(true);
    expect(errs(registerSchema.safeParse({ ...base, identityType: "PASSPORT", identityNumber: "N12" }))).toContain("identityNumber");
  });
  it("passwords must match", () => expect(errs(registerSchema.safeParse({ ...base, confirmPassword: "Other1234" }))).toContain("confirmPassword"));
});

describe("field rules", () => {
  it("mobile is 10 digits starting with 05", () => {
    expect(mobileSchema.safeParse("0551234567").success).toBe(true);
    expect(mobileSchema.safeParse("551234567").success).toBe(false);
    expect(mobileSchema.safeParse("0651234567").success).toBe(false);
  });
  it("password needs 8+ chars, a letter and a digit", () => {
    expect(passwordSchema.safeParse("abcdefgh").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("abcd1234").success).toBe(true);
  });
  it("info request due date must be within 30 days and a department is needed for internal requests", () => {
    const q = "يرجى تزويدنا بسجل الفواتير للأشهر الثلاثة الأخيرة.";
    expect(infoRequestSchema.safeParse({ targetType: "PROVIDER", question: q, dueDate: iso(new Date(Date.now() + 5 * day)) }).success).toBe(true);
    expect(errs(infoRequestSchema.safeParse({ targetType: "PROVIDER", question: q, dueDate: iso(new Date(Date.now() + 40 * day)) }))).toContain("dueDate");
    expect(errs(infoRequestSchema.safeParse({ targetType: "DEPARTMENT", question: q, dueDate: iso(new Date(Date.now() + 5 * day)) }))).toContain("departmentId");
  });
  it("an upheld decision needs a corrective action; a dismissal does not", () => {
    const d = { decisionText: "قبول الشكوى وإلزام مقدم الخدمة برد المبلغ.", justification: "ثبت من الفواتير المرفقة تكرار الخصم دون مسوغ تعاقدي." };
    expect(errs(decisionSchema.safeParse({ ...d, outcome: "UPHELD" }))).toContain("correctiveAction");
    expect(decisionSchema.safeParse({ ...d, outcome: "DISMISSED" }).success).toBe(true);
  });
});

import { arDays, dueText } from "@/lib/format";
describe("Arabic day counting", () => {
  it("uses the correct counted form", () => {
    expect([1, 2, 3, 10, 11, 24].map(arDays)).toEqual(["يوم واحد", "يومان", "3 أيام", "10 أيام", "11 يوماً", "24 يوماً"]);
  });
  it("dueText marks overdue dates", () => {
    const now = new Date("2026-12-18T09:00:00Z");
    expect(dueText(new Date("2026-11-24T09:00:00Z"), now)).toEqual({ text: "متأخر — 24 يوماً", overdue: true });
    expect(dueText(new Date("2026-12-18T09:00:00Z"), now).text).toBe("يستحق اليوم");
  });
});
