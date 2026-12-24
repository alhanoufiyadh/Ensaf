// Bilingual messages that travel from the server (zod schemas, server actions) to the
// browser as opaque tokens. The browser renders each token in the current language,
// so a validation error switches language together with the rest of the page.
import type { Locale } from "../preferences";

const MARK = "\u2063i18n:";

export type Bi = { ar: string; en: string };

/** Encodes a message in both languages as one string (safe to use as a zod message). */
export function bi(ar: string, en: string): string {
  return MARK + JSON.stringify({ ar, en });
}

export function isBi(s: unknown): s is string {
  return typeof s === "string" && s.startsWith(MARK);
}

/** Renders a token in the given language. Plain strings are returned unchanged. */
export function localize(s: string | undefined | null, locale: Locale): string | undefined {
  if (s == null) return undefined;
  if (!isBi(s)) return s;
  try {
    const m = JSON.parse(s.slice(MARK.length)) as Bi;
    return locale === "en" ? m.en : m.ar;
  } catch {
    return s;
  }
}

type MessageState = { error?: string; message?: string; fieldErrors?: Record<string, string | undefined> };
/** Renders every message of a server action result in the given language. */
export function localizeState<T extends MessageState>(state: T, locale: Locale): T {
  if (!state.error && !state.message && !state.fieldErrors) return state;
  const fieldErrors = state.fieldErrors
    ? Object.fromEntries(Object.entries(state.fieldErrors).map(([k, v]) => [k, localize(v, locale)]))
    : undefined;
  return { ...state, error: localize(state.error, locale), message: localize(state.message, locale), fieldErrors };
}

/** Arabic counted noun for characters: 3–10 أحرف، otherwise حرفاً. */
const arChars = (n: number) => (n >= 3 && n <= 10 ? `${n} أحرف` : `${n} حرفاً`);

// ---- Field catalogue: key → label in both languages (+ Arabic grammatical gender) ----
export const FIELDS = {
  email: { ar: "البريد الإلكتروني", en: "Email address" },
  password: { ar: "كلمة المرور", en: "Password", f: true },
  currentPassword: { ar: "كلمة المرور الحالية", en: "Current password", f: true },
  confirmPassword: { ar: "تأكيد كلمة المرور", en: "Password confirmation" },
  mobile: { ar: "رقم الجوال", en: "Mobile number" },
  code: { ar: "رمز التحقق", en: "Verification code" },
  fullName: { ar: "الاسم الكامل", en: "Full name" },
  identityType: { ar: "نوع الهوية", en: "ID type" },
  identityNumber: { ar: "رقم الهوية", en: "ID number" },
  provider: { ar: "مقدم الخدمة", en: "Service provider" },
  category: { ar: "تصنيف الشكوى", en: "Complaint category" },
  subject: { ar: "عنوان الشكوى", en: "Complaint title" },
  description: { ar: "تفاصيل الشكوى", en: "Complaint details", f: true, pl: true },
  incidentDate: { ar: "تاريخ الواقعة", en: "Incident date" },
  reason: { ar: "السبب", en: "Reason" },
  team: { ar: "الفريق", en: "Team" },
  researcher: { ar: "الباحث", en: "Researcher" },
  question: { ar: "نص الطلب", en: "Request text" },
  dueDate: { ar: "تاريخ الاستحقاق", en: "Due date" },
  responseText: { ar: "نص الرد", en: "Response text" },
  note: { ar: "الملاحظة", en: "Note", f: true },
  findings: { ar: "نتائج الدراسة", en: "Findings", f: true, pl: true },
  facts: { ar: "وقائع الحالة", en: "Case facts", f: true, pl: true },
  recommendationText: { ar: "مسوّغات التوصية", en: "Recommendation reasons", f: true },
  decisionText: { ar: "نص القرار", en: "Decision text" },
  justification: { ar: "مسوّغات القرار", en: "Decision reasons", f: true },
  implementation: { ar: "وصف ما تم تنفيذه", en: "Implementation description" },
  implementationDue: { ar: "مهلة التنفيذ", en: "Implementation deadline", f: true },
  rating: { ar: "التقييم", en: "Rating" },
  department: { ar: "الإدارة الداخلية", en: "Internal department" },
  target: { ar: "الجهة", en: "Recipient" },
  outcome: { ar: "نتيجة القرار", en: "Decision outcome" },
  recommendedOutcome: { ar: "التوصية", en: "Recommendation", f: true },
  role: { ar: "الدور", en: "Role" },
  providerReference: { ar: "الرقم المرجعي لدى مقدم الخدمة", en: "Provider reference number" },
  refName: { ar: "الاسم", en: "Name" },
  refNameEn: { ar: "الاسم بالإنجليزية", en: "English name" },
  sector: { ar: "القطاع", en: "Sector" },
  licenseNo: { ar: "رقم الترخيص", en: "Licence number" },
} as const satisfies Record<string, { ar: string; en: string; f?: boolean; pl?: boolean }>;

export type FieldKey = keyof typeof FIELDS;
/** f: Arabic feminine agreement (مطلوبة). pl: English plural agreement ("are required"). */
const field = (k: FieldKey) => FIELDS[k] as { ar: string; en: string; f?: boolean; pl?: boolean };

// ---- Message catalogue: key → bilingual text ----
export const V = {
  required: (k: FieldKey) => bi(`${field(k).ar} ${field(k).f ? "مطلوبة" : "مطلوب"}`, `${field(k).en} ${field(k).pl ? "are" : "is"} required`),
  minLength: (k: FieldKey, n: number) => bi(`${field(k).ar}: ${arChars(n)} على الأقل`, `${field(k).en} must be at least ${n} characters`),
  maxLength: (k: FieldKey, n: number) => bi(`${field(k).ar}: ${arChars(n)} كحد أقصى`, `${field(k).en} must be at most ${n} characters`),
  choose: (k: FieldKey) => bi(`اختر ${field(k).ar}`, `Select the ${field(k).en.toLowerCase()}`),
  emailFormat: () => bi("صيغة البريد الإلكتروني غير صحيحة", "Enter a valid email address, like name@example.com"),
  mobileFormat: () => bi("رقم الجوال 10 أرقام ويبدأ بـ 05", "The mobile number must be 10 digits starting with 05"),
  codeFormat: () => bi("رمز التحقق 6 أرقام", "The verification code is 6 digits"),
  passwordLength: () => bi("كلمة المرور 8 أحرف على الأقل", "The password must be at least 8 characters"),
  passwordLetter: () => bi("كلمة المرور يجب أن تحتوي على حرف إنجليزي واحد على الأقل", "The password must include at least one English letter"),
  passwordDigit: () => bi("كلمة المرور يجب أن تحتوي على رقم واحد على الأقل", "The password must include at least one digit"),
  passwordMismatch: () => bi("كلمتا المرور غير متطابقتين", "The passwords do not match"),
  identityFirst: () => bi("اختر نوع الهوية أولاً", "Select an ID type first"),
  nationalId: () => bi("رقم الهوية الوطنية 10 أرقام ويبدأ بـ 1", "A national ID is 10 digits starting with 1"),
  iqama: () => bi("رقم الإقامة 10 أرقام ويبدأ بـ 2", "A residence permit number is 10 digits starting with 2"),
  passport: () => bi("رقم الجواز من 6 إلى 12 حرفاً أو رقماً إنجليزياً", "A passport number is 6 to 12 English letters or digits"),
  terms: () => bi("يجب الإقرار بصحة البيانات", "You must confirm that the details are accurate"),
  declaration: () => bi("يجب الإقرار بصحة المعلومات قبل الإرسال", "You must confirm the information is accurate before submitting"),
  futureDate: () => bi("تاريخ الواقعة لا يمكن أن يكون في المستقبل", "The incident date cannot be in the future"),
  tooOld: () => bi("لا تُقبل الشكاوى على وقائع مضى عليها أكثر من سنة", "Complaints about incidents more than a year old are not accepted"),
  fixFields: () => bi("يرجى تصحيح الحقول المشار إليها.", "Please correct the highlighted fields."),
  unexpected: () => bi("حدث خطأ غير متوقع. حاول مرة أخرى.", "Something went wrong. Please try again."),
  dueWindow: () => bi("تاريخ الاستحقاق بين اليوم و30 يوماً", "The due date must be between today and 30 days from now"),
  futureDeadline: () => bi("مهلة التنفيذ يجب أن تكون في المستقبل", "The implementation deadline must be in the future"),
  correctiveAction: () => bi("حدّد الإجراء التصحيحي المطلوب من مقدم الخدمة (10 أحرف على الأقل)", "Describe the corrective action required from the provider (at least 10 characters)"),
};
