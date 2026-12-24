// Working checklists. They guide the review; they do not block any step of the workflow.
export type ChecklistItem = { key: string; label: [string, string] };

export const RESEARCH_CHECKLIST: ChecklistItem[] = [
  { key: "contacted", label: ["تأكدت أن المستفيد تواصل مع مقدم الخدمة أولًا", "Confirmed the beneficiary contacted the provider first"] },
  { key: "documents", label: ["راجعت مستندات الشكوى ومرفقاتها", "Reviewed the complaint documents and attachments"] },
  { key: "providerResponse", label: ["حصلت على إفادة مقدم الخدمة أو سبب عدمها", "Obtained the provider's response, or recorded why not"] },
  { key: "deadlines", label: ["تحققت من التواريخ والمهل ذات العلاقة", "Checked the relevant dates and time limits"] },
  { key: "evidence", label: ["قيّمت كفاية الأدلة لدى الطرفين", "Assessed whether both sides' evidence is sufficient"] },
  { key: "remedy", label: ["حدّدت المعالجة أو التعويض المناسب", "Identified the appropriate remedy or compensation"] },
];

export const LEGAL_CHECKLIST: ChecklistItem[] = [
  { key: "jurisdiction", label: ["الاختصاص: الشكوى ضمن اختصاص الجهة", "Jurisdiction: the complaint is within our remit"] },
  { key: "admissibility", label: ["القبول الشكلي: البيانات والمستندات الأساسية مكتملة", "Procedural admissibility: the core details and documents are complete"] },
  { key: "providerFirst", label: ["قدّم المستفيد شكواه لمقدم الخدمة أولًا", "The beneficiary complained to the provider first"] },
  { key: "deadlines", label: ["المهل الإجرائية المطبقة مستوفاة", "The applicable procedural time limits are met"] },
  { key: "evidence", label: ["كفاية الأدلة الداعمة", "The supporting evidence is sufficient"] },
  { key: "remedy", label: ["التعويض أو المعالجة المناسبة", "The appropriate compensation or remedy"] },
];

export function parseChecklist(raw: string | null | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
