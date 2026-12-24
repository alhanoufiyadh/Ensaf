"use client";
import { useTranslator } from "@/components/layout/Preferences";
import { useEffect, useRef, useState } from "react";
import { UserCheck } from "lucide-react";
import { ActionForm, SelectField, SubmitButton, TextField, TextareaField, useFormState } from "@/components/ui/Form";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { FileInput } from "@/components/ui/FileInput";
import { cn } from "@/lib/cn";
import { OUTCOMES } from "@/lib/constants";
import { useLocale } from "@/components/layout/Preferences";
import { labels } from "@/lib/i18n/labels";
import { castVoteAction } from "@/server/actions/committee";
import {
  addComplaintFilesAction, addNoteAction, assignComplaintAction, createInfoRequestAction, issueDecisionAction, reportImplementationAction,
  respondInfoRequestAction, reviewImplementationAction, saveReportAction, sendForImplementationAction,
} from "@/server/actions/workflow";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const inDays = (n: number) => iso(new Date(Date.now() + n * 86400000));
const useOutcomeOptions = () => {
  const L = labels(useLocale());
  return OUTCOMES.map((o) => ({ value: o, label: L.outcome(o) }));
};

export type Candidate = { id: number; name: string; teamName: string; specialist: boolean; specializations: string[]; active: number; overdue: number; score: number };

/** Assignment with a transparent rule-based recommendation; the manager decides (enhancement 4). */
export function AssignForm({ complaintId, candidates, recommendedId, currentId, rule, reassign }: { complaintId: number; candidates: Candidate[]; recommendedId: number | null; currentId?: number | null; rule: string; reassign?: boolean }) {
  const t = useTranslator();
  const rec = candidates.find((c) => c.id === recommendedId);
  return (
    <ActionForm action={assignComplaintAction} className="space-y-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      {recommendedId && <input type="hidden" name="recommendedId" value={recommendedId} />}
      {rec && rec.id !== currentId && (
        <div className="rounded-md border border-brand-200 bg-brand-50/60 px-4 py-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-brand-800">
            <UserCheck className="size-4" strokeWidth={1.7} aria-hidden /> {t("الترشيح:", "Recommended:")} {rec.name}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            {rec.specialist ? t("متخصص في تصنيف هذه الشكوى", "Specialises in this complaint's category") : t("لا يوجد باحث متخصص متاح", "No specialist researcher is available")}{t("، ولديه ", "; has ")}<span className="num">{rec.active}</span> {t("شكاوى نشطة", "active complaints")}
            {rec.overdue ? <>{t("، و", " and ")}<span className="num">{rec.overdue}</span> {t("طلبات متأخرة", "overdue requests")}</> : ""}.
          </p>
          <p className="mt-1 text-2xs text-ink-500">{t("قاعدة الترشيح:", "Recommendation rule:")} {rule}. {t("القرار النهائي لك.", "The final decision is yours.")}</p>
        </div>
      )}
      <SearchSelect
        name="researcherId"
        label={t("الباحث", "Researcher")}
        required
        defaultValue={rec && rec.id !== currentId ? String(rec.id) : undefined}
        options={candidates
          .filter((c) => c.id !== currentId)
          .map((c) => ({
            value: String(c.id),
            label: c.name,
            description: `${c.teamName} · ${c.active} ${t("نشطة", "active")}${c.overdue ? ` · ${c.overdue} ${t("متأخرة", "overdue")}` : ""}${c.specializations.length ? ` · ${c.specializations.join(t("، ", ", "))}` : ""}`,
            badge: c.id === recommendedId ? t("مرشّح", "Recommended") : c.specialist ? t("متخصص", "Specialist") : undefined,
          }))}
      />
      <TextareaField name="reason" label={reassign ? t("سبب إعادة الإسناد", "Reason for reassignment") : t("ملاحظة (اختياري)", "Note (optional)")} required={reassign} rows={2} hint={reassign ? t("يظهر في سجل الإسناد والتدقيق", "Shown in the assignment history and audit log") : undefined} />
      <SubmitButton className="w-full">{reassign ? t("إعادة الإسناد", "Reassign") : t("إسناد الشكوى", "Assign complaint")}</SubmitButton>
    </ActionForm>
  );
}

export function SendForImplementationForm({ complaintId, defaultDays }: { complaintId: number; defaultDays: number }) {
  const t = useTranslator();
  return (
    <ActionForm action={sendForImplementationAction} className="space-y-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <TextField name="dueDate" type="date" label={t("مهلة التنفيذ", "Implementation deadline")} required defaultValue={inDays(defaultDays)} min={inDays(1)} hint={t(`الافتراضي ${defaultDays} يوماً من اليوم`, `Default: ${defaultDays} days from today`)} />
      <SubmitButton className="w-full">{t("إحالة القرار للتنفيذ", "Send decision for implementation")}</SubmitButton>
    </ActionForm>
  );
}

type Target = "PROVIDER" | "DEPARTMENT" | "BENEFICIARY";
/** Editable starting points for a request; the researcher adjusts the text before sending. */
const REQUEST_TEMPLATES: Record<Target, { key: string; title: [string, string]; text: [string, string] }[]> = {
  PROVIDER: [
    { key: "position", title: ["موقف مقدم الخدمة", "Provider's position"], text: ["نأمل إفادتنا بموقفكم من موضوع الشكوى، مع بيان الإجراءات التي اتُّخذت عند تواصل المستفيد معكم وسبب عدم معالجة البلاغ، وإرفاق ما يثبت ذلك.", "Please state your position on this complaint, the steps you took when the beneficiary contacted you and why the issue was not resolved, with supporting evidence."] },
    { key: "records", title: ["كشف حساب وسجلات", "Account statement and records"], text: ["نأمل تزويدنا بكشف حساب المستفيد وسجل التعاملات والمكالمات ذات العلاقة خلال الفترة محل الشكوى.", "Please send the beneficiary's account statement and the related transaction and call records for the period of the complaint."] },
    { key: "remedy", title: ["المعالجة المقترحة", "Proposed remedy"], text: ["نأمل إفادتنا بما إذا كنتم مستعدين لمعالجة الشكوى وديًا، وبيان المعالجة المقترحة ومدتها.", "Please tell us whether you are willing to settle this complaint and describe the remedy you propose and its timing."] },
  ],
  DEPARTMENT: [
    { key: "legal", title: ["رأي قانوني", "Legal opinion"], text: ["نأمل إفادتنا بالرأي النظامي حول اختصاص الجهة بنظر الشكوى، وقبولها شكلًا، ومدى التزام مقدم الخدمة بالشروط المعتمدة.", "Please give your opinion on our jurisdiction over this complaint, its procedural admissibility and whether the provider met the approved terms."] },
    { key: "technical", title: ["تقييم فني", "Technical assessment"], text: ["نأمل تقييم الجوانب الفنية في موضوع الشكوى وإفادتنا بمدى مطابقة الخدمة للمستوى المعتمد.", "Please assess the technical side of this complaint and tell us whether the service met the approved level."] },
  ],
  BENEFICIARY: [
    { key: "documents", title: ["مستندات داعمة", "Supporting documents"], text: ["نأمل تزويدنا بالمستندات التي تدعم شكواك، مثل الفاتورة أو صورة الرسالة أو رقم البلاغ لدى مقدم الخدمة.", "Please send documents that support your complaint, such as the bill, a screenshot of the message or the provider's ticket number."] },
    { key: "details", title: ["توضيح التفاصيل", "Clarify the details"], text: ["نأمل توضيح تاريخ المشكلة والمبلغ محل الخلاف وما تم في تواصلك مع مقدم الخدمة.", "Please clarify when the problem happened, the amount in dispute and what happened when you contacted the provider."] },
  ],
};

export function InfoRequestForm({ complaintId, providerName, departments, defaultDays }: { complaintId: number; providerName: string; departments: { id: number; nameAr: string; nameEn?: string | null }[]; defaultDays: number }) {
  const tr = useTranslator();
  const locale = useLocale();
  const [target, setTarget] = useState<Target>("PROVIDER");
  const [question, setQuestion] = useState<{ text: string; v: number }>({ text: "", v: 0 });
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: Event) => { setQuestion((q) => ({ text: String((e as CustomEvent).detail ?? ""), v: q.v + 1 })); formRef.current?.closest("details")?.setAttribute("open", ""); };
    window.addEventListener("ensaf:use-request-draft", on);
    return () => window.removeEventListener("ensaf:use-request-draft", on);
  }, []);
  const applyTemplate = (text: string) => {
    const current = formRef.current?.querySelector<HTMLTextAreaElement>('textarea[name="question"]')?.value.trim() ?? "";
    if (current && current !== text && !window.confirm(tr("استبدال النص الحالي بالقالب؟", "Replace the current text with this template?"))) return;
    setQuestion((q) => ({ text, v: q.v + 1 }));
  };
  const targetLabel = (t: Target) => (t === "PROVIDER" ? tr(`مقدم الخدمة (${providerName})`, `The provider (${providerName})`) : t === "DEPARTMENT" ? tr("إدارة داخلية", "An internal department") : tr("المستفيد", "The beneficiary"));
  return (
    <ActionForm action={createInfoRequestAction} resetOnSuccess className="space-y-4">
      <div ref={formRef} className="space-y-4">
        <input type="hidden" name="complaintId" value={complaintId} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-800">{tr("الجهة المطلوب منها الإفادة", "Request a response from")}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(["PROVIDER", "DEPARTMENT", "BENEFICIARY"] as const).map((t) => (
              <label key={t} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm", target === t ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line-strong hover:bg-ink-900/[0.03]")}>
                <input type="radio" name="targetType" value={t} checked={target === t} onChange={() => setTarget(t)} className="accent-brand-700" />
                {targetLabel(t)}
              </label>
            ))}
          </div>
        </fieldset>
        {target === "DEPARTMENT" && <SelectField name="departmentId" label={tr("الإدارة", "Department")} required options={departments.map((d) => ({ value: d.id, label: locale === "en" && d.nameEn ? d.nameEn : d.nameAr }))} />}
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-600">{tr("قوالب جاهزة (قابلة للتعديل):", "Templates (you can edit the text):")}</p>
          <div className="flex flex-wrap gap-2">
            {REQUEST_TEMPLATES[target].map((tpl) => (
              <button key={tpl.key} type="button" onClick={() => applyTemplate(tr(...tpl.text))} className="h-8 cursor-pointer rounded-full border border-line-strong px-3 text-xs font-medium text-ink-700 hover:border-brand-600 hover:bg-brand-50 hover:text-brand-800">
                {tr(...tpl.title)}
              </button>
            ))}
          </div>
        </div>
        <TextareaField key={question.v} name="question" label={tr("نص الطلب", "Request")} required rows={5} defaultValue={question.text || undefined} hint={tr("حدّد المعلومات أو المستندات المطلوبة بوضوح.", "State clearly which information or documents you need.")} />
        <TextField name="dueDate" type="date" label={tr("موعد الرد", "Response due")} required defaultValue={inDays(defaultDays)} min={inDays(0)} max={inDays(30)} />
        <FileInput label={tr("مرفقات داعمة (اختياري)", "Supporting files (optional)")} />
      </div>
      <SubmitButton>{tr("إرسال الطلب", "Send request")}</SubmitButton>
    </ActionForm>
  );
}

export function NoteForm({ complaintId }: { complaintId: number }) {
  const t = useTranslator();
  return (
    <ActionForm action={addNoteAction} resetOnSuccess className="space-y-3">
      <input type="hidden" name="complaintId" value={complaintId} />
      <TextareaField name="body" label={t("ملاحظة داخلية", "Internal note")} rows={3} hint={t("لا تظهر للمستفيد أو مقدم الخدمة.", "Not shown to the beneficiary or the provider.")} />
      <SubmitButton variant="secondary" size="sm">{t("إضافة الملاحظة", "Add note")}</SubmitButton>
    </ActionForm>
  );
}

function OutcomeDependent({ name, label, hint, initialOutcome, defaultValue, children }: { name: string; label: string; hint: string; initialOutcome?: string; defaultValue?: string; children: (setOutcome: (o: string) => void) => React.ReactNode }) {
  const state = useFormState();
  const [outcome, setOutcome] = useState(state.values?.recommendedOutcome ?? state.values?.outcome ?? initialOutcome ?? "");
  return (
    <>
      {children(setOutcome)}
      {outcome && outcome !== "DISMISSED" && <TextareaField name={name} label={label} required rows={3} hint={hint} defaultValue={defaultValue} />}
    </>
  );
}

export function ReportForm({ complaintId, initial, canSubmit, openRequests }: { complaintId: number; initial?: { facts?: string | null; findings: string; recommendedOutcome: string; recommendationText: string; recommendedAction: string | null }; canSubmit: boolean; openRequests: number }) {
  const t = useTranslator();
  const outcomeOptions = useOutcomeOptions();
  return (
    <ActionForm action={saveReportAction} className="space-y-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <TextareaField name="facts" label={t("1. وقائع الحالة", "1. Case facts")} rows={4} defaultValue={initial?.facts ?? undefined} hint={t("ما ثبت من الوقائع والتواريخ والمبالغ. مطلوبة عند الرفع إلى اللجنة.", "What is established: events, dates and amounts. Required to send to the committee.")} />
      <TextareaField name="findings" label={t("2. التحليل", "2. Analysis")} required rows={6} defaultValue={initial?.findings} hint={t("تحليل الإفادات والأدلة ومدى التزام مقدم الخدمة.", "Your analysis of the responses, the evidence and the provider's compliance.")} />
      <OutcomeDependent name="recommendedAction" label={t("4. التعويض أو المعالجة المقترحة", "4. Proposed compensation or remedy")} hint={t("ما يجب على مقدم الخدمة فعله لمعالجة الشكوى.", "What the provider must do to resolve the complaint.")} initialOutcome={initial?.recommendedOutcome} defaultValue={initial?.recommendedAction ?? undefined}>
        {(set) => (
          <>
            <SelectField name="recommendedOutcome" label={t("3. التوصية", "3. Recommendation")} required options={outcomeOptions} defaultValue={initial?.recommendedOutcome} onChange={(e) => set(e.target.value)} />
            <TextareaField name="recommendationText" label={t("مسوّغات التوصية", "Reasons for the recommendation")} required rows={4} defaultValue={initial?.recommendationText} />
          </>
        )}
      </OutcomeDependent>
      {openRequests > 0 && <p className="text-xs text-warning-700">{openRequests === 1 ? t("لا يمكن الرفع إلى اللجنة قبل الرد على طلب الإفادة المفتوح أو إلغائه.", "You can send this to the committee once the open response request is answered or cancelled.") : t(`لا يمكن الرفع إلى اللجنة قبل الرد على طلبات الإفادة المفتوحة (${openRequests}) أو إلغائها.`, `You can send this to the committee once the ${openRequests} open response requests are answered or cancelled.`)}</p>}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <SubmitButton name="intent" value="draft" variant="secondary">{t("حفظ كمسودة", "Save draft")}</SubmitButton>
        <SubmitButton name="intent" value="submit" disabled={!canSubmit || openRequests > 0} pendingText={t("جارٍ الرفع…", "Sending…")}>{t("حفظ ورفع إلى اللجنة", "Save and send to the committee")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function DecisionForm({ complaintId, recommended }: { complaintId: number; recommended?: { outcome: string; action: string | null } }) {
  const t = useTranslator();
  const L = labels(useLocale());
  const outcomeOptions = useOutcomeOptions();
  return (
    <ActionForm action={issueDecisionAction} className="space-y-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <OutcomeDependent name="correctiveAction" label={t("الإجراء المطلوب من مقدم الخدمة", "Action required from the provider")} hint={t("يُبلغ به مقدم الخدمة ويُتابع تنفيذه.", "The provider is told about it and its implementation is followed up.")} initialOutcome={recommended?.outcome} defaultValue={recommended?.action ?? undefined}>
        {(set) => (
          <>
            <SelectField name="outcome" label={t("نتيجة القرار", "Outcome")} required options={outcomeOptions} defaultValue={recommended?.outcome} onChange={(e) => set(e.target.value)} hint={recommended ? `${t("توصية الباحث:", "Researcher's recommendation:")} ${L.outcome(recommended.outcome)}` : undefined} />
            <TextareaField name="decisionText" label={t("نص القرار", "Decision")} required rows={3} />
            <TextareaField name="justification" label={t("المسوّغات", "Reasons")} required rows={4} hint={t("تظهر للمستفيد ومقدم الخدمة.", "Shown to the beneficiary and the provider.")} />
          </>
        )}
      </OutcomeDependent>
      <p className="rounded-md bg-subtle px-3 py-2 text-xs text-ink-600">{t("القرار نهائي بعد إصداره، ويُبلغ به المستفيد والباحث ومدير الشكاوى فوراً.", "The decision is final once issued. The beneficiary, the researcher and the complaints manager are told immediately.")}</p>
      <SubmitButton>{t("إصدار القرار", "Issue decision")}</SubmitButton>
    </ActionForm>
  );
}

export function RespondForm({ requestId }: { requestId: number }) {
  const t = useTranslator();
  return (
    <ActionForm action={respondInfoRequestAction} className="space-y-4">
      <input type="hidden" name="requestId" value={requestId} />
      <TextareaField name="responseText" label={t("نص الرد", "Response")} required rows={6} />
      <FileInput label={t("مستندات داعمة (اختياري)", "Supporting documents (optional)")} />
      <SubmitButton>{t("إرسال الرد", "Send response")}</SubmitButton>
    </ActionForm>
  );
}

export function ImplementationForm({ complaintId }: { complaintId: number }) {
  const t = useTranslator();
  return (
    <ActionForm action={reportImplementationAction} className="space-y-4">
      <input type="hidden" name="complaintId" value={complaintId} />
      <TextareaField name="description" label={t("وصف ما تم تنفيذه", "What was implemented")} required rows={5} hint={t("اذكر الإجراء وتاريخه وأي مبالغ أو مراجع مرتبطة به.", "State the action, its date and any related amounts or references.")} />
      <FileInput label={t("أدلة التنفيذ", "Evidence of implementation")} hint={t("إلزامي: مستند واحد على الأقل (PDF أو صورة أو DOCX)", "Required: at least one document (PDF, image or DOCX)")} />
      <SubmitButton>{t("إرسال بلاغ التنفيذ", "Send implementation report")}</SubmitButton>
    </ActionForm>
  );
}

export function ReviewImplementationForm({ reportId }: { reportId: number }) {
  const t = useTranslator();
  const [verdict, setVerdict] = useState("VERIFIED");
  return (
    <ActionForm action={reviewImplementationAction} className="space-y-3 border-t border-line pt-3">
      <input type="hidden" name="reportId" value={reportId} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm font-medium text-ink-800">{t("نتيجة التحقق", "Verification result")}</legend>
        {[{ v: "VERIFIED", l: t("تم التنفيذ", "Implemented") }, { v: "REJECTED", l: t("التنفيذ غير مكتمل", "Not fully implemented") }].map((o) => (
          <label key={o.v} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm", verdict === o.v ? (o.v === "VERIFIED" ? "border-brand-600 bg-brand-50" : "border-danger-600 bg-danger-50") : "border-line-strong")}>
            <input type="radio" name="verdict" value={o.v} checked={verdict === o.v} onChange={() => setVerdict(o.v)} className="accent-brand-700" />
            {o.l}
          </label>
        ))}
      </fieldset>
      <TextareaField name="reason" label={verdict === "VERIFIED" ? t("ما تم التحقق منه", "What was verified") : t("سبب الرفض", "Reason for rejection")} required rows={2} />
      <SubmitButton variant={verdict === "VERIFIED" ? "primary" : "danger"}>{verdict === "VERIFIED" ? t("اعتماد التنفيذ", "Approve implementation") : t("رفض البلاغ", "Reject report")}</SubmitButton>
    </ActionForm>
  );
}

export function AddFilesForm({ complaintId }: { complaintId: number }) {
  const t = useTranslator();
  return (
    <ActionForm action={addComplaintFilesAction} resetOnSuccess className="space-y-3">
      <input type="hidden" name="complaintId" value={complaintId} />
      <FileInput label={t("إضافة مستندات", "Add documents")} />
      <SubmitButton variant="secondary" size="sm" pendingText={t("جارٍ الرفع…", "Uploading…")}>{t("رفع المستندات", "Upload documents")}</SubmitButton>
    </ActionForm>
  );
}

/** Committee member's vote; may be changed until the decision is issued. */
export function VoteForm({ complaintId, mine }: { complaintId: number; mine?: { outcome: string; comment: string | null } }) {
  const t = useTranslator();
  const outcomeOptions = useOutcomeOptions();
  return (
    <ActionForm action={castVoteAction} className="space-y-3">
      <input type="hidden" name="complaintId" value={complaintId} />
      <SelectField name="outcome" label={t("صوتك", "Your vote")} required options={outcomeOptions} defaultValue={mine?.outcome} />
      <TextareaField name="comment" label={t("تعليق للأعضاء (اختياري)", "Comment for members (optional)")} rows={3} defaultValue={mine?.comment ?? undefined} />
      <SubmitButton variant="secondary">{mine ? t("تحديث صوتي", "Update my vote") : t("تسجيل صوتي", "Record my vote")}</SubmitButton>
    </ActionForm>
  );
}
