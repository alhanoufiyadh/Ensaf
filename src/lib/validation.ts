import { z } from "zod";
import { IDENTITY_TYPES, OUTCOMES } from "./constants";
import { V, type FieldKey } from "./i18n/messages";

// Every message is a bilingual token from the catalogue in ./i18n/messages; the browser
// shows it in the current language. "Required" is always checked before length or format,
// so an empty field never shows a format or length message.

// Cross-field rules must run even when another field already failed (zod skips them otherwise).
const always = { when: () => true } as const;
const filled = (s: unknown): s is string => typeof s === "string" && s.trim().length > 0;

const text = (k: FieldKey, min: number, max: number) => {
  let s = z.string({ error: V.required(k) }).trim().min(1, V.required(k));
  if (min > 1) s = s.min(min, V.minLength(k, min));
  return s.max(max, V.maxLength(k, max));
};

export const mobileSchema = z
  .string({ error: V.required("mobile") })
  .trim()
  .min(1, V.required("mobile"))
  .regex(/^05\d{8}$/, V.mobileFormat());

export const emailSchema = z
  .string({ error: V.required("email") })
  .trim()
  .min(1, V.required("email"))
  .toLowerCase()
  .email(V.emailFormat());

export const passwordSchema = z
  .string({ error: V.required("password") })
  .min(1, V.required("password"))
  .min(8, V.passwordLength())
  .regex(/[A-Za-z]/, V.passwordLetter())
  .regex(/\d/, V.passwordDigit());

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: V.required("password") }).min(1, V.required("password")),
});

export const otpRequestSchema = z.object({ mobile: mobileSchema });
export const otpVerifySchema = z.object({
  mobile: mobileSchema,
  code: z.string({ error: V.required("code") }).trim().min(1, V.required("code")).regex(/^\d{6}$/, V.codeFormat()),
});

const ID_FORMAT: Record<(typeof IDENTITY_TYPES)[number], { re: RegExp; msg: () => string }> = {
  NATIONAL_ID: { re: /^1\d{9}$/, msg: V.nationalId },
  IQAMA: { re: /^2\d{9}$/, msg: V.iqama },
  PASSPORT: { re: /^[A-Za-z0-9]{6,12}$/, msg: V.passport },
};
const isIdType = (t: unknown): t is (typeof IDENTITY_TYPES)[number] => IDENTITY_TYPES.includes(t as never);

export const registerSchema = z
  .object({
    fullName: text("fullName", 6, 80),
    identityType: z.enum(IDENTITY_TYPES, { error: V.choose("identityType") }),
    // Checked below, only once an ID type is chosen, so the form shows one message at a time.
    identityNumber: z.string().trim().optional().default(""),
    mobile: mobileSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string({ error: V.required("confirmPassword") }).min(1, V.required("confirmPassword")),
    terms: z.literal("on", { error: V.terms() }),
  })
  .refine((v) => !isIdType(v.identityType) || filled(v.identityNumber), { path: ["identityNumber"], message: V.required("identityNumber"), ...always })
  .superRefine((v, ctx) => {
    if (isIdType(v.identityType) && filled(v.identityNumber) && !ID_FORMAT[v.identityType].re.test(v.identityNumber.trim()))
      ctx.addIssue({ code: "custom", path: ["identityNumber"], message: ID_FORMAT[v.identityType].msg() });
  })
  .refine((v) => !filled(v.confirmPassword) || !filled(v.password) || v.password === v.confirmPassword, {
    path: ["confirmPassword"], message: V.passwordMismatch(), ...always,
  });

const idField = (k: FieldKey) => z.coerce.number({ error: V.required(k) }).int().positive(V.required(k));
const validDate = (d: unknown): d is Date => d instanceof Date && !Number.isNaN(d.getTime());

export const complaintSchema = z
  .object({
    providerId: idField("provider"),
    categoryId: idField("category"),
    subject: text("subject", 10, 150),
    description: text("description", 30, 3000),
    incidentDate: z.coerce.date({ error: V.required("incidentDate") }),
    providerReference: z.string().trim().max(60, V.maxLength("providerReference", 60)).optional(),
    declaration: z.literal("on", { error: V.declaration() }),
  })
  .refine((v) => !validDate(v.incidentDate) || v.incidentDate <= new Date(), { path: ["incidentDate"], message: V.futureDate(), ...always })
  .refine((v) => !validDate(v.incidentDate) || v.incidentDate >= new Date(Date.now() - 366 * 86400000), { path: ["incidentDate"], message: V.tooOld(), ...always });

export const reasonSchema = z.object({ reason: text("reason", 10, 1000) });

export const assignSchema = z.object({
  teamId: idField("team"),
  researcherId: idField("researcher"),
  reason: z.string().trim().max(500).optional(),
  recommendedId: z.coerce.number().optional(),
});

export const infoRequestSchema = z
  .object({
    targetType: z.enum(["DEPARTMENT", "PROVIDER", "BENEFICIARY"], { error: V.choose("target") }),
    departmentId: z.coerce.number().optional(),
    question: text("question", 15, 2000),
    dueDate: z.coerce.date({ error: V.required("dueDate") }),
  })
  .superRefine((v, ctx) => {
    if (v.targetType === "DEPARTMENT" && !v.departmentId)
      ctx.addIssue({ code: "custom", path: ["departmentId"], message: V.choose("department") });
    const days = (v.dueDate.getTime() - Date.now()) / 86400000;
    if (days < 0 || days > 31) ctx.addIssue({ code: "custom", path: ["dueDate"], message: V.dueWindow() });
  });

export const responseSchema = z.object({ responseText: text("responseText", 15, 3000) });
export const noteSchema = z.object({ body: text("note", 3, 2000) });

export const reportSchema = z.object({
  facts: z.string().trim().max(5000).optional(),
  findings: text("findings", 30, 5000),
  recommendedOutcome: z.enum(OUTCOMES, { error: V.choose("recommendedOutcome") }),
  recommendationText: text("recommendationText", 20, 3000),
  recommendedAction: z.string().trim().max(1000).optional(),
});

export const decisionSchema = z
  .object({
    outcome: z.enum(OUTCOMES, { error: V.choose("outcome") }),
    decisionText: text("decisionText", 20, 3000),
    justification: text("justification", 30, 3000),
    correctiveAction: z.string().trim().max(1500).optional(),
  })
  .refine((v) => v.outcome === "DISMISSED" || !OUTCOMES.includes(v.outcome) || (v.correctiveAction?.length ?? 0) >= 10, {
    path: ["correctiveAction"], message: V.correctiveAction(), ...always,
  });

export const implementationSchema = z.object({ description: text("implementation", 20, 3000) });

export const sendForImplementationSchema = z.object({
  dueDate: z.coerce.date({ error: V.required("implementationDue") }).refine((d) => d.getTime() > Date.now(), V.futureDeadline()),
});

export const userSchema = z
  .object({
    fullName: text("fullName", 6, 80),
    email: emailSchema,
    mobile: mobileSchema,
    role: z.enum(["ADMIN", "RESEARCHER", "DEPARTMENT_REP", "PROVIDER_REP", "COMMITTEE_MEMBER", "BENEFICIARY"], { error: V.choose("role") }),
    jobTitle: z.string().trim().max(80).optional(),
    teamId: z.coerce.number().optional(),
    departmentId: z.coerce.number().optional(),
    providerId: z.coerce.number().optional(),
    password: z.string().optional(),
    isActive: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role === "RESEARCHER" && !v.teamId) ctx.addIssue({ code: "custom", path: ["teamId"], message: V.choose("team") });
    if (v.role === "DEPARTMENT_REP" && !v.departmentId) ctx.addIssue({ code: "custom", path: ["departmentId"], message: V.choose("department") });
    if (v.role === "PROVIDER_REP" && !v.providerId) ctx.addIssue({ code: "custom", path: ["providerId"], message: V.choose("provider") });
  });
