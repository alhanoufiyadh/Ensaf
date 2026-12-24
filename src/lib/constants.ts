// Shared enumerations and Arabic labels. Single source for UI text of codes.

export const ROLES = [
  "BENEFICIARY",
  "ADMIN",
  "RESEARCHER",
  "DEPARTMENT_REP",
  "PROVIDER_REP",
  "COMMITTEE_MEMBER",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  BENEFICIARY: "مستفيد",
  ADMIN: "مدير الشكاوى",
  RESEARCHER: "باحث",
  DEPARTMENT_REP: "ممثل إدارة داخلية",
  PROVIDER_REP: "ممثل مقدم خدمة",
  COMMITTEE_MEMBER: "عضو اللجنة",
};

/** Home route of each role's workspace */
export const ROLE_HOME: Record<Role, string> = {
  BENEFICIARY: "/beneficiary",
  ADMIN: "/admin",
  RESEARCHER: "/researcher",
  DEPARTMENT_REP: "/department",
  PROVIDER_REP: "/provider",
  COMMITTEE_MEMBER: "/committee",
};

export const IDENTITY_TYPES = ["NATIONAL_ID", "IQAMA", "PASSPORT"] as const;
export type IdentityType = (typeof IDENTITY_TYPES)[number];
export const IDENTITY_LABELS: Record<IdentityType, string> = {
  NATIONAL_ID: "هوية وطنية (مواطن)",
  IQAMA: "إقامة (مقيم)",
  PASSPORT: "جواز سفر (زائر)",
};

export const SECTORS = ["TELECOM", "ENERGY", "WATER", "TRANSPORT", "ECOMMERCE", "BANKING"] as const;
export type Sector = (typeof SECTORS)[number];
export const SECTOR_LABELS: Record<Sector, string> = {
  TELECOM: "الاتصالات",
  ENERGY: "الطاقة",
  WATER: "المياه",
  TRANSPORT: "النقل",
  ECOMMERCE: "التجارة الإلكترونية",
  BANKING: "الخدمات المصرفية",
};

export const OUTCOMES = ["UPHELD", "PARTIALLY_UPHELD", "DISMISSED"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABELS: Record<Outcome, string> = {
  UPHELD: "قبول الشكوى",
  PARTIALLY_UPHELD: "قبول الشكوى جزئياً",
  DISMISSED: "عدم قبول الشكوى موضوعاً",
};
export const outcomeNeedsAction = (o: string) => o === "UPHELD" || o === "PARTIALLY_UPHELD";

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  OPEN: "مفتوح",
  ANSWERED: "تم الرد",
  CANCELLED: "ملغى",
};
export const IMPL_STATUS_LABELS: Record<string, string> = {
  SUBMITTED: "بانتظار التحقق",
  VERIFIED: "تم التحقق",
  REJECTED: "مرفوض",
};
export const TARGET_LABELS: Record<string, string> = {
  DEPARTMENT: "إدارة داخلية",
  PROVIDER: "مقدم الخدمة",
  BENEFICIARY: "المستفيد",
};

export const FILE_RULES = {
  maxBytes: 5 * 1024 * 1024,
  maxFiles: 5,
  extensions: ["pdf", "jpg", "jpeg", "png", "docx"],
  label: "PDF أو JPG أو PNG أو DOCX — حتى 5 ميجابايت للملف، و5 ملفات كحد أقصى",
};

export const OTP_RULES = { length: 6, ttlMinutes: 5, maxAttempts: 3, resendSeconds: 60 };
export const LOCKOUT = { maxFailures: 5, minutes: 15 };
export const DEFAULT_REQUEST_DAYS = 5;
/** Internal service targets (training assumptions, shown as targets, not legal deadlines). */
export const STUDY_SLA_DAYS = 15; // from assignment to recommendation
export const COMMITTEE_SLA_DAYS = 10; // from arrival at the committee to decision
export const DEFAULT_IMPLEMENTATION_DAYS = 14;
export const MAX_OPEN_PER_PROVIDER = 3;
export const PAGE_SIZE = 15;
