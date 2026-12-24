"use client";
import { Honeypot } from "@/components/ui/Honeypot";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileText } from "lucide-react";
import type { ActionState } from "@/lib/action";
import { submitComplaintAction } from "@/server/actions/workflow";
import { cn } from "@/lib/cn";
import { fmtBytes, fmtDate, fmtTime } from "@/lib/format";
import { categorySuggestion } from "@/lib/complaint-assistance";
import { MultilingualNote } from "@/components/translate/MultilingualNote";
import { takeHandoff } from "@/lib/assistant/handoff";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { AssistantResult } from "@/components/assistant/AssistantResult";
import { TranslatePanel, NO_TRANSLATION, type TranslationState } from "@/components/translate/TranslatePanel";
import { possibleDuplicates, saveComplaintDraft } from "@/server/actions/beneficiary-tools";
import { parseSector } from "@/lib/complaint-sector";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { labels, refDescription, refName } from "@/lib/i18n/labels";
import { localize, localizeState, V } from "@/lib/i18n/messages";
import { SECTORS, type Sector } from "@/lib/constants";
import { Alert } from "@/components/ui/States";
import { Button, buttonClass } from "@/components/ui/Button";
import { controlClass, focusFirstInvalid } from "@/components/ui/Form";
import { FileInput } from "@/components/ui/FileInput";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { FormCtxProvider, submitWith } from "@/components/ui/Form";

type Draft = { revision: number; fields: Record<string, string> | null; updatedAt: string };

type Opt = { id: number; nameAr: string; nameEn?: string | null; sector?: string; description?: string | null; descriptionEn?: string | null };

const STEPS = [
  { key: "who", title: ["الجهة والتصنيف", "Provider and category"], fields: ["providerId", "categoryId"] },
  { key: "what", title: ["تفاصيل الشكوى", "Complaint details"], fields: ["subject", "description", "incidentDate", "providerReference"] },
  { key: "docs", title: ["المستندات", "Documents"], fields: ["files"] },
  { key: "review", title: ["المراجعة والإرسال", "Review and submit"], fields: ["declaration"] },
] as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Four-step complaint submission (enhancement 1). All steps live in ONE form so
 * the server validates everything again on submit; step checks here are only
 * for guidance.
 */
export function ComplaintWizard({ providers, categories, initialSector, draft }: { providers: Opt[]; categories: Opt[]; initialSector?: Sector; draft: Draft | null }) {
  const t = useTranslator();
  const locale = useLocale();
  const L = labels(locale);
  const [sector, setSector] = useState<Sector | undefined>(initialSector ?? parseSector(draft?.fields?.sector));
  const [chosenCategory, setChosenCategory] = useState(draft?.fields?.categoryId ?? "");
  const [description, setDescription] = useState(draft?.fields?.description ?? "");
  const [subject, setSubject] = useState(draft?.fields?.subject ?? "");
  const [tr, setTr] = useState<TranslationState>(NO_TRANSLATION);
  const [duplicates, setDuplicates] = useState<{ id: number; referenceNo: string }[]>([]);
  const [savedAt, setSavedAt] = useState(draft?.fields ? draft.updatedAt : "");
  const [draftState, setDraftState] = useState<"idle" | "saving" | "error">("idle");
  const revision = useRef(draft?.revision ?? 0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef(Promise.resolve());
  const [rawState, action, pending] = useActionState<ActionState, FormData>(submitComplaintAction, {});
  const state = localizeState(rawState, locale);
  const [step, setStep] = useState(0);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const fields = draft?.fields ?? {};
    return initialSector && fields.sector !== initialSector ? { ...fields, providerId: "" } : fields;
  });
  // Values already typed into their own fields count as given, so the assistant does not ask for them again.
  const [known, setKnown] = useState({ date: !!vals.incidentDate, reference: !!vals.providerReference?.trim() });
  const [files, setFiles] = useState<File[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const [handedOff, setHandedOff] = useState(false);
  const [heldText, setHeldText] = useState<string | null>(null); // carried text waiting because a draft description already exists
  const focusInvalidOnStep = useRef(false);
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      if (state.message) sessionStorage.setItem("ensaf_toast", JSON.stringify({ message: state.message, tone: "success" }));
      router.push(state.redirectTo);
      return;
    }
    const errs = Object.keys(state.fieldErrors ?? {});
    let target = step;
    if (errs.length) {
      const i = STEPS.findIndex((s) => s.fields.some((f) => errs.includes(f)));
      if (i >= 0) target = i;
    } else if (rawState.error && /ملف|المرفق|الملفات/.test(localize(rawState.error, "ar") ?? "")) target = 2;
    if (errs.length || rawState.error) {
      // Move focus to the first invalid field (or the error summary) once the right step is shown.
      if (target === step) focusFirstInvalid(form.current);
      else { focusInvalidOnStep.current = true; setStep(target); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawState]);

  useEffect(() => {
    if (focusInvalidOnStep.current) { focusInvalidOnStep.current = false; focusFirstInvalid(form.current); }
    else heading.current?.focus();
  }, [step]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);
  // Save the translation (and its approval) with the draft; skip the first render so opening a draft does not rewrite it.
  const firstTr = useRef(true);
  useEffect(() => { if (firstTr.current) { firstTr.current = false; return; } scheduleDraft(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tr.persist]);

  const read = () => {
    const fd = new FormData(form.current!);
    const o: Record<string, string> = {};
    fd.forEach((v, k) => typeof v === "string" && (o[k] = v));
    return o;
  };

  function queueDraft(fields: Record<string, string> | null) {
    saving.current = saving.current.then(async () => {
      try {
        const result = await saveComplaintDraft(fields, revision.current);
        if (!result) { setDraftState("error"); return; }
        revision.current = result.revision;
        setSavedAt(fields ? result.updatedAt : "");
        setDraftState("idle");
        if (!fields) window.location.reload();
      } catch { setDraftState("error"); }
    });
  }

  const scheduleDraft = () => {
    clearTimeout(saveTimer.current);
    setDraftState("saving");
    saveTimer.current = setTimeout(() => {
      const { providerId, categoryId, subject, description, incidentDate, providerReference, sector, tr } = read();
      queueDraft({ providerId, categoryId, subject, description, incidentDate, providerReference, sector, ...(tr ? { tr } : {}) });
    }, 450);
  };

  // The category hint and the assistant read what was typed together with the translation (when there is one), so
  // switching between original and translation never changes the analysis.
  const suggestion = categorySuggestion(tr.analysisExtra ? `${description}\n${tr.analysisExtra}` : description, categories);
  // Text carried from the public assistant fills an empty description once (never over a draft the person already has).
  useEffect(() => {
    const carried = takeHandoff();
    const box = form.current?.elements.namedItem("description") as HTMLTextAreaElement | null;
    if (!carried || !box) return;
    if (box.value.trim()) { setHeldText(carried); return; } // a draft exists: ask, never overwrite
    box.value = carried;
    setDescription(carried);
    setHandedOff(true);
    scheduleDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const assist = analyzeComplaint(description, { sourceLang: tr.sourceLang, extra: tr.analysisExtra, known });

  const check = (i: number) => {
    const v = read();
    const e: Record<string, string> = {};
    if (i === 0) {
      if (!v.providerId) e.providerId = V.choose("provider");
      if (!v.categoryId) e.categoryId = V.choose("category");
    }
    if (i === 1) {
      const subject = (v.subject ?? "").trim(), desc = (v.description ?? "").trim();
      if (!subject) e.subject = V.required("subject"); else if (subject.length < 10) e.subject = V.minLength("subject", 10);
      if (!desc) e.description = V.required("description"); else if (desc.length < 30) e.description = V.minLength("description", 30);
      else if (tr.pending) e.description = t("وافق على الترجمة أو تجاهلها قبل المتابعة.", "Approve or discard the translation before continuing.");
      if (!v.incidentDate) e.incidentDate = V.required("incidentDate");
      else if (new Date(v.incidentDate) > new Date()) e.incidentDate = V.futureDate();
    }
    setLocal(e);
    setVals(v);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!check(step)) { focusFirstInvalid(form.current); return; }
    if (step === 2) {
      const v = read();
      setDuplicates([]);
      void possibleDuplicates(v.providerId, v.categoryId, v.description).then(setDuplicates).catch(() => {});
    }
    setStep((s) => Math.min(s + 1, 3));
  };
  const back = () => { setLocal({}); setStep((s) => Math.max(s - 1, 0)); };

  // Local guidance errors take precedence while the user moves between steps.
  const merged: ActionState = localizeState({ ...state, fieldErrors: { ...(state.fieldErrors ?? {}), ...local }, values: { ...(state.values ?? {}), ...vals } }, locale);
  const provider = providers.find((p) => String(p.id) === vals.providerId);
  const category = categories.find((c) => String(c.id) === vals.categoryId);

  return (
    <FormCtxProvider value={merged}>
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label={t("خطوات تقديم الشكوى", "Complaint submission steps")}>
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === step ? "step" : undefined}>
            <div className={cn("h-1 rounded-full", i <= step ? "bg-brand-700" : "bg-line-strong")} />
            <p className={cn("mt-2 flex items-center gap-1.5 text-xs", i === step ? "font-semibold text-brand-800" : i < step ? "text-ink-700" : "text-ink-400")}>
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-2xs", i < step ? "bg-brand-700 text-white" : i === step ? "border-2 border-brand-700 text-brand-700" : "border border-line-strong")}>
                {i < step ? <Check className="size-3" strokeWidth={3} /> : <span className="num">{i + 1}</span>}
              </span>
              <span className="hidden sm:inline">{t(s.title[0], s.title[1])}</span>
            </p>
          </li>
        ))}
      </ol>

      <form ref={form} onChange={(event) => { scheduleDraft(); const el = event.target as HTMLInputElement; if (el.name === "incidentDate") setKnown((k) => ({ ...k, date: !!el.value })); else if (el.name === "providerReference") setKnown((k) => ({ ...k, reference: !!el.value.trim() })); }} onSubmit={(event) => {
        clearTimeout(saveTimer.current);
        submitWith(action)(event);
      }} noValidate className="card">
        <Honeypot />
        <div className="border-b border-line px-5 py-4">
          <p className="text-2xs font-medium text-ink-500">{t("الخطوة", "Step")} <span className="num">{step + 1}</span> {t("من", "of")} <span className="num">4</span></p>
          <div className="my-2 flex flex-wrap items-center gap-2 text-xs text-ink-600">
            <span role="status">{draftState === "saving" ? t("جارٍ حفظ المسودة…", "Saving draft…") : draftState === "error" ? t("تعذّر حفظ المسودة. أعِد تحميلها إذا كانت مفتوحة في تبويب آخر.", "Draft could not be saved. Reopen it if you are editing in another tab.") : savedAt ? `${t("حُفظت المسودة", "Draft saved")} · ${fmtTime(savedAt, locale)}` : t("تُحفظ الحقول النصية تلقائياً. أعد إرفاق الملفات عند العودة.", "Text fields are saved automatically. Attach your files again when you return.")}</span>
            {savedAt && <button type="button" className="link" onClick={() => {
              if (!window.confirm(t("حذف هذه المسودة؟", "Discard this draft?"))) return;
              clearTimeout(saveTimer.current);
              queueDraft(null);
            }}>{t("حذف المسودة", "Discard draft")}</button>}
          </div>
          <h2 ref={heading} tabIndex={-1} className="mt-0.5 text-lg font-bold outline-none">{t(STEPS[step].title[0], STEPS[step].title[1])}</h2>
        </div>
        {state.error && <Alert tone="danger" className="mx-5 mt-5" tabIndex={-1}>{state.error}</Alert>}
        <div className="mx-5 mt-5 space-y-2 empty:hidden">
            {heldText && (
              <div role="status" data-testid="handoff-conflict" className="space-y-2 rounded-md bg-warning-50 px-3 py-2 text-xs text-warning-800">
                <p>{t("لديك مسودة بوصف محفوظ، فلم نستبدلها بنص المساعد.", "You already have a draft description, so the assistant text was not applied.")}</p>
                <p className="flex flex-wrap gap-3">
                  <button type="button" data-testid="handoff-replace" className="min-h-11 font-semibold underline" onClick={() => { const box = form.current?.elements.namedItem("description") as HTMLTextAreaElement | null; if (box) { box.value = heldText; setDescription(heldText); scheduleDraft(); } setHeldText(null); setHandedOff(true); }}>{t("استبدل وصف المسودة بنص المساعد", "Replace the draft description with the assistant text")}</button>
                  <button type="button" data-testid="handoff-keep" className="min-h-11 underline" onClick={() => setHeldText(null)}>{t("أبقِ مسودتي", "Keep my draft")}</button>
                </p>
              </div>
            )}
            {handedOff && <p role="status" className="rounded-md bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800">{t("نُقل نص شكواك من المساعد. راجعه وأكمل بقية البيانات.", "Your text was carried over from the assistant. Review it and complete the other details.")}</p>}
        </div>

        <div className="px-5 py-5">
          <section hidden={step !== 0} className="space-y-5">
            <label className="block text-sm font-medium text-ink-800">
              {t("القطاع", "Sector")}
              <select name="sector" value={sector ?? ""} onChange={(event) => {
                setSector(parseSector(event.target.value));
                setVals((values) => ({ ...values, providerId: "" }));
              }}
                className={cn("mt-1.5 h-10 border-line-strong", controlClass)}>
                <option value="">{t("جميع القطاعات", "All sectors")}</option>
                {SECTORS.map((key) => <option key={key} value={key}>{L.sector(key)}</option>)}
              </select>
            </label>
            <SearchSelect key={`${sector ?? "all"}-${locale}`} name="providerId" label={t("مقدم الخدمة", "Service provider")} required placeholder={t("ابحث باسم مقدم الخدمة", "Search by provider name")}
              defaultValue={providers.some((p) => String(p.id) === merged.values?.providerId && (!sector || p.sector === sector)) ? merged.values?.providerId : ""}
              options={providers.filter((p) => !sector || p.sector === sector).map((p) => ({ value: String(p.id), label: refName(p, locale), description: p.sector ? L.sector(p.sector) : undefined }))}
              onChange={scheduleDraft} hint={t("مقدم الخدمة المرخص الذي تشتكي منه.", "The licensed service provider your complaint is about.")} />
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-ink-800">{t("تصنيف الشكوى", "Complaint category")}<span className="ms-0.5 text-danger-600" aria-hidden>*</span></legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {categories.map((c) => (
                  <label key={c.id} className="flex cursor-pointer gap-3 rounded-md border border-line-strong px-3 py-2.5 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                    <input type="radio" name="categoryId" value={c.id} aria-invalid={!!merged.fieldErrors?.categoryId} aria-describedby={merged.fieldErrors?.categoryId ? "cw-categoryId-err" : undefined} checked={chosenCategory === String(c.id)} onChange={() => setChosenCategory(String(c.id))} className="mt-1 accent-brand-700" />
                    <span>
                      <span className="block text-sm font-medium text-ink-900">{refName(c, locale)}</span>
                      {refDescription(c, locale) && <span className="block text-xs leading-relaxed text-ink-500">{refDescription(c, locale)}</span>}
                    </span>
                  </label>
                ))}
              </div>
              {merged.fieldErrors?.categoryId && <p id="cw-categoryId-err" className="mt-1.5 text-xs font-medium text-danger-600">{merged.fieldErrors.categoryId}</p>}
            </fieldset>
          </section>

          <section hidden={step !== 1} className="space-y-5">
            <Input name="subject" label={t("عنوان الشكوى", "Complaint title")} required onChange={(e) => setSubject(e.target.value)} hint={t("جملة قصيرة تلخص المشكلة (10–150 حرفاً).", "A short sentence that sums up the problem (10–150 characters).")} state={merged} maxLength={150} />
            <MultilingualNote />
            <Input name="description" label={t("تفاصيل الشكوى", "Complaint details")} required multiline hint={t("ماذا حدث، ومتى، وما الذي تطلبه من مقدم الخدمة؟ (30 حرفاً على الأقل)", "What happened, when, and what do you want the provider to do? (at least 30 characters)")} state={merged} maxLength={3000} onDescription={setDescription} />
            <TranslatePanel mode="form" text={description} title={subject} initial={draft?.fields?.tr} onChange={setTr} />
            <input type="hidden" name="tr" value={tr.persist ?? ""} />
            {tr.approved && <><input type="hidden" name="translatedDescription" value={tr.approved.text} />{tr.approved.title && <input type="hidden" name="translatedSubject" value={tr.approved.title} />}<input type="hidden" name="translationTarget" value={tr.approved.target} /><input type="hidden" name="translationSource" value={tr.approved.lang ?? ""} /></>}
            {suggestion && <div className="rounded-md border border-line bg-subtle p-3 text-sm">
              <p>{t("التصنيف المقترح", "Suggested category")} · <strong>{refName(suggestion, locale)}</strong></p>
              <p className="mt-1 text-xs text-ink-600">{t("بناءً على الكلمات", "Based on the words")} · {suggestion.matches.join(t("، ", ", "))}</p>
              {chosenCategory !== String(suggestion.id) && <Button size="sm" variant="subtle" className="mt-2" onClick={() => {
                setChosenCategory(String(suggestion.id));
                scheduleDraft();
              }}>{t("استخدام الاقتراح", "Use suggestion")}</Button>}
            </div>}
            {!assist.empty && <details className="rounded-md border border-line bg-canvas p-3" open={assist.sensitive.length > 0}>
              <summary className="cursor-pointer text-sm font-semibold text-brand-700">{t("مساعد إنصاف: مراجعة سريعة لوصفك", "Ensaf assistant: a quick review of your description")}</summary>
              <div className="mt-3"><AssistantResult a={assist} compact /></div>
            </details>}
            <div className="grid gap-5 sm:grid-cols-2">
              <Input name="incidentDate" label={t("تاريخ الواقعة", "Incident date")} type="date" required state={merged} max={iso(new Date())} min={iso(new Date(Date.now() - 365 * 86400000))} hint={t("خلال السنة الماضية", "Within the last year")} />
              <Input name="providerReference" label={t("رقم البلاغ لدى مقدم الخدمة", "Provider report number")} state={merged} ltr hint={t("إن وُجد، يسرّع دراسة الشكوى", "Optional. It speeds up the review")} maxLength={60} />
            </div>
          </section>

          <section hidden={step !== 2} className="space-y-3">
            <p className="text-sm text-ink-600">{t("أرفق ما يدعم شكواك: الفواتير، صور الشاشة، المراسلات مع مقدم الخدمة. المرفقات اختيارية.", "Attach anything that supports your complaint, such as bills, screenshots or messages with the provider. Attachments are optional.")}</p>
            <FileInput onFilesChange={setFiles} hint={L.fileRules()} />
          </section>

          <section hidden={step !== 3} className="space-y-5">
            {duplicates.length > 0 && <Alert tone="warning">
              {t("قد تكون بعض شكاواك السابقة مشابهة. راجعها أو تابع الإرسال إذا كانت هذه شكوى مختلفة.", "Some of your previous complaints may be similar. Review them or continue if this is a separate issue.")}
              <ul className="mt-2 flex flex-wrap gap-3">{duplicates.map(({ id, referenceNo }) => <li key={id}><a href={`/beneficiary/complaints/${id}`} target="_blank" rel="noopener" className="link" dir="ltr">{referenceNo}</a></li>)}</ul>
            </Alert>}
            <dl className="divide-y divide-line rounded-md border border-line text-sm">
              {[
                [t("مقدم الخدمة", "Service provider"), provider ? refName(provider, locale) : "", 0],
                [t("التصنيف", "Category"), category ? refName(category, locale) : "", 0],
                [t("العنوان", "Title"), vals.subject, 1],
                [t("التفاصيل", "Details"), vals.description, 1],
                ...(tr.approved ? [[t("الترجمة المعتمدة", "Approved translation"), [tr.approved.title, tr.approved.text].filter(Boolean).join("\n"), 1]] : []),
                [t("تاريخ الواقعة", "Incident date"), vals.incidentDate ? fmtDate(vals.incidentDate, locale) : "", 1],
                [t("رقم البلاغ لدى مقدم الخدمة", "Provider report number"), vals.providerReference || "—", 1],
              ].map(([k, v, s]) => (
                <div key={k as string} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr_auto] sm:gap-4">
                  <dt className="text-ink-500">{k}</dt>
                  <dd className="whitespace-pre-line text-ink-900">{v || "—"}</dd>
                  <dd><button type="button" onClick={() => setStep(s as number)} className="text-xs font-medium text-brand-700 hover:underline">{t("تعديل", "Edit")}</button></dd>
                </div>
              ))}
              <div className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr_auto] sm:gap-4">
                <dt className="text-ink-500">{t("المرفقات", "Attachments")}</dt>
                <dd>
                  {files.length === 0 ? t("لا توجد مرفقات", "No attachments") : (
                    <ul className="space-y-1">
                      {files.map((f) => <li key={f.name} className="flex items-center gap-1.5 text-ink-800"><FileText className="size-3.5 text-ink-400" />{f.name} <span className="num text-2xs text-ink-400">({fmtBytes(f.size, locale)})</span></li>)}
                    </ul>
                  )}
                </dd>
                <dd><button type="button" onClick={() => setStep(2)} className="text-xs font-medium text-brand-700 hover:underline">{t("تعديل", "Edit")}</button></dd>
              </div>
            </dl>
            <label className="flex gap-3 rounded-md bg-subtle px-4 py-3 text-sm leading-relaxed text-ink-800">
              <input type="checkbox" name="declaration" className="mt-1 size-4 accent-brand-700" aria-invalid={!!merged.fieldErrors?.declaration} aria-describedby={merged.fieldErrors?.declaration ? "cw-declaration-err" : undefined} />
              <span>{t("أقر بأن المعلومات المقدمة صحيحة، وأنني تواصلت مع مقدم الخدمة قبل تقديم هذه الشكوى، وأوافق على مشاركة تفاصيل الشكوى معه لغرض الرد عليها.", "I confirm the information is accurate, that I contacted the provider before filing this complaint, and I agree to share its details with the provider so it can respond.")}</span>
            </label>
            {merged.fieldErrors?.declaration && <p id="cw-declaration-err" className="text-xs font-medium text-danger-600">{merged.fieldErrors.declaration}</p>}
          </section>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
          {step > 0 ? <Button variant="ghost" onClick={back} icon={<ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" />}>{t("السابق", "Back")}</Button> : <span />}
          {step < 3 ? (
            <Button onClick={next}>{t("التالي", "Next")} <ArrowLeft className="size-4 ltr:rotate-180" /></Button>
          ) : (
            <button type="submit" disabled={pending} className={buttonClass("primary", "md")}>{pending ? t("جارٍ الإرسال…", "Submitting…") : t("إرسال الشكوى", "Submit complaint")}</button>
          )}
        </div>
      </form>
    </FormCtxProvider>
  );
}

function Input({ name, label, hint, required, multiline, state, ltr, onDescription, ...rest }: { name: string; label: string; hint?: string; required?: boolean; multiline?: boolean; state: ActionState; ltr?: boolean; onDescription?: (value: string) => void } & React.InputHTMLAttributes<HTMLInputElement>) {
  const err = state.fieldErrors?.[name];
  const id = `cw-${name}`;
  const cls = cn(controlClass, err && "border-danger-600 focus:border-danger-600", ltr && "text-left [direction:ltr]");
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-800">
        {label}{required && <span className="ms-0.5 text-danger-600" aria-hidden>*</span>}
      </label>
      {multiline ? (
        <textarea id={id} name={name} dir="auto" rows={6} onChange={(event) => onDescription?.(event.target.value)} defaultValue={state.values?.[name]} aria-invalid={!!err} aria-describedby={`${id}-d`} maxLength={rest.maxLength} className={cn(cls, "py-2.5 leading-relaxed")} />
      ) : (
        <input id={id} name={name} dir={ltr ? undefined : "auto"} defaultValue={state.values?.[name]} aria-invalid={!!err} aria-describedby={`${id}-d`} className={cn(cls, "h-10")} {...rest} />
      )}
      <p id={`${id}-d`} className={cn("mt-1.5 text-xs", err ? "font-medium text-danger-600" : "text-ink-500")}>{err ?? hint}</p>
    </div>
  );
}
