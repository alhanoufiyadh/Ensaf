import { describe, expect, it } from "vitest";
import type { ZodError } from "zod";
import { bi, localize, localizeState } from "@/lib/i18n/messages";
import { loginSchema, registerSchema } from "@/lib/validation";
import { fmtDate, fmtDateShort, fmtRelative, fmtTime } from "@/lib/format";
import { labels, refName } from "@/lib/i18n/labels";
import { STATUSES } from "@/server/workflow/transitions";

/** The first message per field, exactly as the form shows it (see zodFieldErrors in lib/action). */
function shown(r: { success: boolean; error?: ZodError }, locale: "ar" | "en") {
  const out: Record<string, string> = {};
  if (r.success) return out;
  for (const i of r.error!.issues) {
    const k = String(i.path[0]);
    if (!out[k]) out[k] = localize(i.message, locale)!;
  }
  return out;
}
const ARABIC = /[\u0600-\u06FF]/;

describe("bilingual messages", () => {
  it("decodes to the requested language and leaves plain text alone", () => {
    const m = bi("مطلوب", "Required");
    expect(localize(m, "ar")).toBe("مطلوب");
    expect(localize(m, "en")).toBe("Required");
    expect(localize("نص عادي", "en")).toBe("نص عادي");
  });
  it("localises a whole action state", () => {
    const s = localizeState({ error: bi("خطأ", "Error"), fieldErrors: { email: bi("مطلوب", "Required") } }, "en");
    expect(s).toEqual({ error: "Error", fieldErrors: { email: "Required" } });
  });
});

describe("sign-in and registration messages (items 9–13)", () => {
  it("empty password reads «كلمة المرور مطلوبة» (feminine agreement)", () => {
    expect(shown(loginSchema.safeParse({ email: "a@b.co", password: "" }), "ar").password).toBe("كلمة المرور مطلوبة");
  });
  it("empty email says required, not invalid format, in both languages", () => {
    const r = loginSchema.safeParse({ email: "", password: "x" });
    expect(shown(r, "ar").email).toBe("البريد الإلكتروني مطلوب");
    expect(shown(r, "en").email).toBe("Email address is required");
    expect(shown(loginSchema.safeParse({ email: "abc", password: "x" }), "en").email).toMatch(/valid email/);
  });
  it("empty full name says required before the length rule", () => {
    expect(shown(registerSchema.safeParse({ fullName: "" }), "ar").fullName).toBe("الاسم الكامل مطلوب");
    expect(shown(registerSchema.safeParse({ fullName: "علي" }), "ar").fullName).toMatch(/6/);
  });
  it("empty password confirmation is required even when other fields fail", () => {
    const e = shown(registerSchema.safeParse({ fullName: "", identityType: "", password: "Passw0rd!", confirmPassword: "" }), "ar");
    expect(e.confirmPassword).toBe("تأكيد كلمة المرور مطلوب");
  });
  it("mismatched confirmation is reported even when other fields fail", () => {
    const e = shown(registerSchema.safeParse({ fullName: "", identityType: "", password: "Passw0rd!", confirmPassword: "Passw0rd?" }), "en");
    expect(e.confirmPassword).toBe("The passwords do not match");
  });
  it("does not ask for an ID number before an ID type is chosen", () => {
    const e = shown(registerSchema.safeParse({ identityType: "", identityNumber: "" }), "ar");
    expect(e.identityType).toBeDefined();
    expect(e.identityNumber).toBeUndefined();
    expect(shown(registerSchema.safeParse({ identityType: "NATIONAL_ID", identityNumber: "" }), "ar").identityNumber).toBe("رقم الهوية مطلوب");
  });
  it("English messages contain no Arabic and Arabic messages contain no English words", () => {
    const r = registerSchema.safeParse({});
    for (const m of Object.values(shown(r, "en"))) expect(m).not.toMatch(ARABIC);
    for (const m of Object.values(shown(r, "ar"))) expect(m).not.toMatch(/[A-Za-z]{3,}/);
  });
});

describe("central date formatting (one style per language)", () => {
  const d = new Date("2026-12-17T06:08:00Z"); // 09:08 Riyadh time
  it("uses the same long date style everywhere", () => {
    expect(fmtDate(d, "ar")).toBe("17 ديسمبر 2026");
    expect(fmtDate(d, "en")).toBe("17 December 2026");
    expect(fmtDateShort(d, "en")).not.toMatch(ARABIC);
  });
  it("formats time with the language's own day-period marker", () => {
    expect(fmtTime(d, "en")).toMatch(/9:08\sAM/);
    expect(fmtTime(d, "ar")).toMatch(/ص/);
  });
  it("relative time follows the language", () => {
    const now = new Date(d.getTime() + 13 * 3600000);
    expect(fmtRelative(d, now, "en")).toBe("13 hours ago");
    expect(fmtRelative(d, now, "ar")).toMatch(ARABIC);
    expect(fmtRelative(d, now, "ar")).not.toMatch(/[A-Za-z]/);
  });
});

describe("reference data and status labels", () => {
  it("every status has an English label, public label and hint", () => {
    const L = labels("en");
    for (const s of STATUSES) {
      expect(L.status(s)).not.toMatch(ARABIC);
      expect(L.publicStatus(s)).not.toMatch(ARABIC);
      expect(L.publicHint(s)).not.toMatch(ARABIC);
    }
  });
  it("uses the English name when there is one, falling back to Arabic", () => {
    expect(refName({ nameAr: "سحاب", nameEn: "Sahab Telecom" }, "en")).toBe("Sahab Telecom");
    expect(refName({ nameAr: "سحاب", nameEn: null }, "en")).toBe("سحاب");
    expect(refName({ nameAr: "سحاب", nameEn: "Sahab Telecom" }, "ar")).toBe("سحاب");
  });
});
