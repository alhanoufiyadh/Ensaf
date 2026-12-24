// Researcher support: drafts built from the case record with fixed templates. Rule-based, not a
// language model. Every output is a starting point the researcher edits; none is sent, filed or
// decided by the assistant, and it never states a legal opinion or a committee outcome.
import { analyzeComplaint } from "./analyze";

type Bi = readonly [string, string];
export type ResearcherInput = {
  referenceNo: string;
  subject: string;
  description: string;
  providerName: [string, string];
  categoryName: [string, string];
  incidentDate: Date;
  providerReference?: string | null;
  attachmentCount: number;
  requests: { targetType: string; status: string; question: string; responseText?: string | null; dueDate: Date }[];
  hasReport: boolean;
  now?: Date;
};
export type Step = { ar: string; en: string; why: Bi; done: boolean };
export type ResearcherAssist = {
  facts: Bi[];
  steps: Step[];
  requestDraft: { ar: string; en: string };
  recommendationDraft: { ar: string; en: string };
  caution: Bi;
};

const fmt = (d: Date) => d.toISOString().slice(0, 10);

export function researcherAssist(i: ResearcherInput): ResearcherAssist {
  const a = analyzeComplaint(i.description);
  const now = i.now ?? new Date();
  const days = Math.max(0, Math.floor((now.getTime() - i.incidentDate.getTime()) / 86_400_000));
  const answered = i.requests.filter((r) => r.status === "ANSWERED");
  const open = i.requests.filter((r) => r.status === "OPEN");
  const providerAsked = i.requests.some((r) => r.targetType === "PROVIDER" && r.status !== "CANCELLED");
  const beneficiaryAsked = i.requests.some((r) => r.targetType === "BENEFICIARY" && r.status !== "CANCELLED");

  const facts: Bi[] = [
    [`رقم الشكوى ${i.referenceNo} ضد ${i.providerName[0]} في تصنيف «${i.categoryName[0]}».`, `Complaint ${i.referenceNo} against ${i.providerName[1]} in “${i.categoryName[1]}”.`],
    [`تاريخ الحادثة المذكور ${fmt(i.incidentDate)} (قبل ${days} يوماً).`, `Stated incident date ${fmt(i.incidentDate)} (${days} days ago).`],
    i.providerReference ? [`رقم البلاغ لدى مقدم الخدمة: ${i.providerReference}.`, `Provider ticket: ${i.providerReference}.`] : ["لم يذكر المستفيد رقم بلاغ لدى مقدم الخدمة.", "The beneficiary gave no provider ticket number."],
    [`المرفقات: ${i.attachmentCount}. طلبات الإفادة: ${i.requests.length} (مجابة ${answered.length}، مفتوحة ${open.length}).`, `Attachments: ${i.attachmentCount}. Response requests: ${i.requests.length} (${answered.length} answered, ${open.length} open).`],
  ];
  if (a.summary) facts.push([`مقتطف من وصف المستفيد: ${a.summary}`, `Extract of the beneficiary's description: ${a.summary}`]);
  for (const r of answered.slice(0, 3)) {
    const who = r.targetType === "PROVIDER" ? ["مقدم الخدمة", "The provider"] : r.targetType === "DEPARTMENT" ? ["الإدارة", "The department"] : ["المستفيد", "The beneficiary"];
    facts.push([`${who[0]} أجاب: ${(r.responseText ?? "").slice(0, 160)}`, `${who[1]} replied: ${(r.responseText ?? "").slice(0, 160)}`]);
  }

  const steps: Step[] = [
    { ar: "طلب إفادة مقدم الخدمة", en: "Request the provider's response", why: ["لا يمكن تقييم الشكوى دون روايته وسجلاته.", "The complaint cannot be assessed without its account and records."], done: providerAsked },
    { ar: "مراجعة المرفقات ومطابقتها بالتواريخ والمبالغ", en: "Check attachments against dates and amounts", why: [`لدى الشكوى ${i.attachmentCount} مرفقات.`, `The complaint has ${i.attachmentCount} attachment(s).`], done: i.attachmentCount > 0 && i.hasReport },
  ];
  if (a.missing.some((m) => m.key === "date" || m.key === "reference" || m.key === "detail") && !beneficiaryAsked)
    steps.push({ ar: "طلب توضيح من المستفيد عن: " + a.missing.filter((m) => ["date", "reference", "detail"].includes(m.key)).map((m) => m.ar).join("، "), en: "Ask the beneficiary to clarify: " + a.missing.filter((m) => ["date", "reference", "detail"].includes(m.key)).map((m) => m.en).join(", "), why: ["وصف المستفيد لا يتضمن هذه العناصر.", "The description does not include these items."], done: false });
  if (a.category?.code === "BILLING") steps.push({ ar: "مقارنة الفواتير وكشف الحساب للفترة المذكورة", en: "Compare invoices and the statement for the stated period", why: ["التصنيف فوترة ورسوم.", "The category is billing and charges."], done: false });
  if (a.category?.code === "OUTAGE" || a.category?.code === "QUALITY") steps.push({ ar: "طلب سجل الانقطاع أو تقارير الجودة للفترة", en: "Request the outage or quality log for the period", why: ["التصنيف انقطاع أو جودة الخدمة.", "The category is outage or service quality."], done: false });
  if (a.category?.code === "SAFETY") steps.push({ ar: "رفع الأمر إلى مدير الشكاوى للنظر في الأولوية", en: "Escalate to the complaints manager to consider priority", why: ["الكلمات تدل على سلامة أو احتيال.", "The wording points to safety or fraud."], done: false });
  if (open.length) steps.push({ ar: `متابعة ${open.length} طلب إفادة مفتوحاً قبل رفع التوصية`, en: `Follow up ${open.length} open request(s) before submitting a recommendation`, why: [`أقرب موعد ${fmt(open.map((r) => r.dueDate).sort((x, y) => x.getTime() - y.getTime())[0])}.`, `Earliest due date ${fmt(open.map((r) => r.dueDate).sort((x, y) => x.getTime() - y.getTime())[0])}.`], done: false });

  const topics = a.missing.filter((m) => !m.key.startsWith("doc-")).slice(0, 0);
  void topics;
  const requestDraft = {
    ar: `إلى ${i.providerName[0]}،\nبخصوص الشكوى رقم ${i.referenceNo} بعنوان «${i.subject}».\nنرجو إفادتنا بما يلي خلال المدة المحددة:\n1. روايتكم للواقعة المؤرخة ${fmt(i.incidentDate)}${i.providerReference ? ` (بلاغكم ${i.providerReference})` : ""}.\n2. السجلات ذات الصلة (فواتير، سجلات تشغيل، مراسلات مع المستفيد).\n3. الإجراءات التي اتُّخذت ونتيجتها.\n4. ما تعتزمون فعله لمعالجة الشكوى إن ثبتت.\nيرجى إرفاق المستندات الداعمة.`,
    en: `To ${i.providerName[1]},\nRegarding complaint ${i.referenceNo}, “${i.subject}”.\nPlease provide the following within the deadline:\n1. Your account of the incident dated ${fmt(i.incidentDate)}${i.providerReference ? ` (your ticket ${i.providerReference})` : ""}.\n2. Relevant records (invoices, operating logs, correspondence with the beneficiary).\n3. The actions taken and their result.\n4. What you intend to do to resolve the complaint if it is confirmed.\nPlease attach supporting documents.`,
  };
  const recommendationDraft = {
    ar: `وقائع الحالة:\n- ${facts.slice(0, 3).map((f) => f[0]).join("\n- ")}\n\nالتحليل: [اكتب تحليلك لإفادات مقدم الخدمة والأدلة هنا]\n\nمسوّغات التوصية: [اربط كل استنتاج بدليل محدد من الملف]\n\nملاحظة: هذه مسودة هيكلية، والتوصية والمسوّغات من مسؤوليتك وحدك.`,
    en: `Case facts:\n- ${facts.slice(0, 3).map((f) => f[1]).join("\n- ")}\n\nAnalysis: [write your analysis of the provider's responses and the evidence here]\n\nReasons: [link each conclusion to specific evidence in the file]\n\nNote: this is a structural draft; the recommendation and its reasons are your responsibility alone.`,
  };
  return { facts, steps, requestDraft, recommendationDraft, caution: ["اقتراحات آلية قائمة على قواعد، وليست رأياً قانونياً ولا قراراً للجنة. راجعها وعدّلها واعتمدها بنفسك.", "Rule-based suggestions, not a legal opinion or a committee decision. Review, edit and approve them yourself."] };
}
