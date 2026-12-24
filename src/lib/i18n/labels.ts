// English counterparts of the Arabic code labels in lib/constants.ts and the workflow
// status table. One place, so every screen names a status, role or sector the same way.
import { IDENTITY_LABELS, OUTCOME_LABELS, REQUEST_STATUS_LABELS, IMPL_STATUS_LABELS, ROLE_LABELS, SECTOR_LABELS, TARGET_LABELS, FILE_RULES, type Role } from "../constants";
import { JOURNEY_STAGES, STATUS_META, type Status } from "@/server/workflow/transitions";
import type { Locale } from "../preferences";
import { AUDIT_ACTION_LABELS } from "@/server/services/audit";

const pick = (locale: Locale, ar: string | undefined, en: string | undefined) => (locale === "en" ? en ?? ar ?? "" : ar ?? "");

export const ROLE_EN: Record<Role, string> = {
  BENEFICIARY: "Beneficiary",
  ADMIN: "Complaints manager",
  RESEARCHER: "Researcher",
  DEPARTMENT_REP: "Department representative",
  PROVIDER_REP: "Service provider representative",
  COMMITTEE_MEMBER: "Committee member",
};

export const IDENTITY_EN: Record<string, string> = {
  NATIONAL_ID: "National ID (citizen)",
  IQAMA: "Residence permit (resident)",
  PASSPORT: "Passport (visitor)",
};

export const SECTOR_EN: Record<string, string> = {
  TELECOM: "Telecommunications",
  ENERGY: "Energy",
  WATER: "Water",
  TRANSPORT: "Transport",
  ECOMMERCE: "E-commerce",
  BANKING: "Banking",
};

export const OUTCOME_EN: Record<string, string> = {
  UPHELD: "Complaint upheld",
  PARTIALLY_UPHELD: "Complaint partially upheld",
  DISMISSED: "Complaint not upheld",
};

const REQUEST_STATUS_EN: Record<string, string> = { OPEN: "Open", ANSWERED: "Answered", CANCELLED: "Cancelled" };
const IMPL_STATUS_EN: Record<string, string> = { SUBMITTED: "Awaiting verification", VERIFIED: "Verified", REJECTED: "Rejected" };
const TARGET_EN: Record<string, string> = { DEPARTMENT: "Internal department", PROVIDER: "Service provider", BENEFICIARY: "Beneficiary" };

export const STATUS_EN: Record<Status, { label: string; publicLabel: string; publicHint: string }> = {
  SUBMITTED: { label: "Submitted", publicLabel: "Submitted", publicHint: "We have received your complaint. It will be checked for completeness and to confirm that it falls within our remit." },
  UNDER_REVIEW: { label: "Under screening", publicLabel: "Under review", publicHint: "We are reviewing the details and attachments of your complaint." },
  ASSIGNED: { label: "Assigned", publicLabel: "Under study", publicHint: "Your complaint has been assigned to a specialist, who will study it and collect the necessary responses." },
  UNDER_INVESTIGATION: { label: "Under study", publicLabel: "Under study", publicHint: "A specialist is studying your complaint, its documents and the responses of the parties involved." },
  AWAITING_CLARIFICATION: { label: "Awaiting responses", publicLabel: "Under study", publicHint: "A specialist is studying your complaint, its documents and the responses of the parties involved." },
  COMMITTEE_REVIEW: { label: "With the committee", publicLabel: "Under study", publicHint: "The study is complete and the committee is reviewing its findings." },
  DECISION_ISSUED: { label: "Decision issued", publicLabel: "Decision issued", publicHint: "The committee has issued its decision on your complaint. You can read the decision and its reasons below." },
  PENDING_IMPLEMENTATION: { label: "Being implemented", publicLabel: "Being implemented", publicHint: "The provider has been notified of the decision, and we are following up on the required action within the deadline." },
  IMPLEMENTATION_REPORTED: { label: "Implementation reported", publicLabel: "Being implemented", publicHint: "The provider has been notified of the decision, and we are following up on the required action within the deadline." },
  RESOLVED: { label: "Implementation verified", publicLabel: "Resolved", publicHint: "We have verified that the provider implemented the decision. The complaint will be closed soon." },
  CLOSED: { label: "Closed", publicLabel: "Closed", publicHint: "The complaint was closed after all steps were completed." },
  REJECTED: { label: "Rejected on form", publicLabel: "Rejected", publicHint: "The complaint could not be accepted, for the reason given below." },
};

const STAGE_EN: Record<number, string> = { 1: "Submission and screening", 2: "Study", 3: "Committee", 4: "Decision", 5: "Implementation", 6: "Closure" };

/** Label lookups in the requested language. Unknown codes fall back to the code itself. */
export const AUDIT_EN: Record<string, string> = {
  VOTE_CAST: "Committee member vote",
  DEMO_ROLE_SWITCH: "Demo role switch",
  LEGAL_DRAFT_SAVED: "Legal opinion draft saved",
  LOGIN: "Signed in",
  LOGIN_OTP: "Signed in with a verification code",
  LOGIN_FAILED: "Failed sign-in attempt",
  ACCOUNT_LOCKED: "Account temporarily locked",
  OTP_SENT: "Verification code sent",
  OTP_FAILED: "Wrong verification code",
  LOGOUT: "Signed out",
  REGISTER: "New beneficiary registered",
  PASSWORD_CHANGED: "Password changed",
  COMPLAINT_CREATED: "Complaint submitted",
  STATUS_CHANGED: "Status changed",
  ASSIGNED: "Assigned",
  REASSIGNED: "Reassigned",
  FILE_UPLOADED: "File uploaded",
  FILE_DOWNLOADED: "File downloaded",
  REQUEST_CREATED: "Response request sent",
  REQUEST_ANSWERED: "Response request answered",
  REQUEST_CANCELLED: "Response request cancelled",
  NOTE_ADDED: "Internal note added",
  REPORT_SAVED: "Findings saved",
  COMMITTEE_RETURN: "Returned by the committee",
  DECISION_ISSUED: "Decision issued",
  IMPLEMENTATION_REPORTED: "Implementation reported",
  IMPLEMENTATION_VERIFIED: "Implementation verified",
  IMPLEMENTATION_REJECTED: "Implementation report rejected",
  USER_CREATED: "User created",
  USER_UPDATED: "User updated",
  REFERENCE_UPDATED: "Reference data updated",
  REFERENCE_CREATED: "Reference data added",
  REFERENCE_ACTIVATED: "Reference data activated",
  REFERENCE_DEACTIVATED: "Reference data deactivated",
  PROFILE_UPDATED: "Profile updated",
  EVALUATOR_ROLE_SWITCH: "Evaluation role switched",
  SYSTEMIC_CONFIRMED: "Systemic problem confirmed",
  SYSTEMIC_WITHDRAWN: "Systemic confirmation withdrawn",
  VOTE_REMOVED: "Vote removed after recusal",
  COMMITTEE_DECLARATION: "No-conflict declaration",
  COMMITTEE_RECUSED: "Recused from a complaint",
  EXPORT_XLSX: "Excel report exported",
  EXPORT_PDF: "PDF report exported",
  EXPORT_CSV: "Report exported",
};

export function labels(locale: Locale) {
  return {
    role: (r: string) => pick(locale, ROLE_LABELS[r as Role], ROLE_EN[r as Role]) || r,
    identity: (t: string) => pick(locale, IDENTITY_LABELS[t as keyof typeof IDENTITY_LABELS], IDENTITY_EN[t]) || t,
    sector: (s: string) => pick(locale, SECTOR_LABELS[s as keyof typeof SECTOR_LABELS], SECTOR_EN[s]) || s,
    outcome: (o: string) => pick(locale, OUTCOME_LABELS[o as keyof typeof OUTCOME_LABELS], OUTCOME_EN[o]) || o,
    requestStatus: (s: string) => pick(locale, REQUEST_STATUS_LABELS[s], REQUEST_STATUS_EN[s]) || s,
    implStatus: (s: string) => pick(locale, IMPL_STATUS_LABELS[s], IMPL_STATUS_EN[s]) || s,
    target: (s: string) => pick(locale, TARGET_LABELS[s], TARGET_EN[s]) || s,
    status: (s: string) => pick(locale, STATUS_META[s as Status]?.label, STATUS_EN[s as Status]?.label) || s,
    publicStatus: (s: string) => pick(locale, STATUS_META[s as Status]?.publicLabel, STATUS_EN[s as Status]?.publicLabel) || s,
    publicHint: (s: string) => pick(locale, STATUS_META[s as Status]?.publicHint, STATUS_EN[s as Status]?.publicHint),
    stage: (n: number) => pick(locale, JOURNEY_STAGES.find((x) => x.stage === n)?.label, STAGE_EN[n]),
    audit: (a: string) => pick(locale, AUDIT_ACTION_LABELS[a], AUDIT_EN[a]) || a,
    fileRules: () => (locale === "en" ? "PDF, JPG, PNG or DOCX, up to 5 MB per file and 5 files in total" : FILE_RULES.label),
  };
}

/** Name of a reference-data record (provider, category, department, team) in the requested language. */
export function refName(r: { nameAr: string; nameEn?: string | null } | null | undefined, locale: Locale): string {
  if (!r) return "—";
  return locale === "en" && r.nameEn ? r.nameEn : r.nameAr;
}
export function refDescription(r: { description?: string | null; descriptionEn?: string | null } | null | undefined, locale: Locale): string | undefined {
  if (!r) return undefined;
  return (locale === "en" ? r.descriptionEn ?? r.description : r.description) ?? undefined;
}

// Seeded demo records carry an English version; what people type is always shown as written.
// The English fields are required in the types so that a query that forgets to select them fails to compile.
export const subjectOf = (c: { subject: string; subjectEn: string | null }, locale: Locale) => (locale === "en" && c.subjectEn) || c.subject;
export const descriptionOf = (c: { description: string; descriptionEn: string | null }, locale: Locale) => (locale === "en" && c.descriptionEn) || c.description;
export const personName = (u: { fullName: string; fullNameEn: string | null }, locale: Locale) => (locale === "en" && u.fullNameEn) || u.fullName;
export const jobTitleOf = (u: { jobTitle: string | null; jobTitleEn: string | null }, locale: Locale) => (locale === "en" && u.jobTitleEn) || u.jobTitle;
