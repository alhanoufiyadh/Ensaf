"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ListChecks, ShieldAlert } from "lucide-react";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { useAnalysisDict, retryDict } from "./useAnalysisDict";
import type { Analysis } from "@/lib/assistant/analyze";
import { localizeAnalysis } from "@/lib/assistant/view";
import { DICTIONARY } from "@/lib/assistant/dictionary";
import { NATIVE_NAME, dirOf, hasNativeName, type AnalysisLang } from "@/lib/translate/languages";
import { cn } from "@/lib/cn";

/**
 * Shared by the wizard and the homepage demo. Every line is a suggestion with its reason.
 * The text comes from the static dictionary, so the analysis can be read in the language the complaint was written in
 * (the default when it is one of the supported languages) or in the interface language, without any network call.
 * This choice is independent of the interface language and of the translation target.
 */
export function AssistantResult({ a, compact = false }: { a: Analysis; compact?: boolean }) {
  const interfaceLang: AnalysisLang = useLocale() === "ar" ? "ar" : "en";
  const t = useTranslator();
  const source = hasNativeName(a.sourceLang) && a.sourceLang !== interfaceLang ? a.sourceLang : null;
  const [choice, setChoice] = useState<"original" | "interface">("original");
  const [, retry] = useState(0);
  const wanted = source && choice === "original" ? source : interfaceLang;
  // The eight written-in languages are immediate; others are produced once on the server from generic labels only.
  const state = useAnalysisDict(wanted);
  const ready = state?.status === "ready" ? state.dict : null;
  const lang = ready ? wanted : interfaceLang;
  const v = localizeAnalysis(a, ready ?? interfaceLang);
  const D = v.D;
  const dir = dirOf(lang);
  const tone = a.completeness >= 75 ? "bg-brand-600" : a.completeness >= 45 ? "bg-warning-600" : "bg-danger-600";
  const control = source && !a.empty && (
    <div className="flex justify-end">
      <div role="group" aria-label={DICTIONARY[interfaceLang].ui.langLabel} className="inline-flex rounded-md border border-line-strong bg-surface p-0.5 text-xs font-semibold">
        {([["original", source], ["interface", interfaceLang]] as const).map(([key, code]) => (
          <button key={key} type="button" aria-pressed={choice === key} onClick={() => setChoice(key)} lang={code} dir={dirOf(code)}
            className={cn("min-h-8 rounded px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600", choice === key ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-subtle")}>
            {NATIVE_NAME[code]}
          </button>
        ))}
      </div>
    </div>
  );
  if (a.empty) return <p className="text-sm text-ink-600" lang={interfaceLang} dir={dirOf(interfaceLang)}>{DICTIONARY[interfaceLang].ui.empty}</p>;
  return (
    <div className="space-y-3 text-sm" aria-live="polite">
      {control}
      {state?.status === "loading" && <p role="status" className="text-xs text-ink-600"><bdi>{NATIVE_NAME[wanted]}</bdi>: {t("جارٍ تجهيز عرض التحليل بهذه اللغة، ويظهر مؤقتاً بلغة الواجهة. لا يُرسل نص شكواك لهذا الغرض.", "Preparing the analysis in this language; it is shown in the interface language meanwhile. Your complaint text is not sent for this.")}</p>}
      {state?.status === "error" && <p role="alert" className="text-xs text-warning-700"><bdi>{NATIVE_NAME[wanted]}</bdi>: {state.message || t("تعذّر تجهيز عرض التحليل بهذه اللغة، فيظهر بلغة الواجهة.", "The analysis could not be prepared in this language, so it is shown in the interface language.")}{" "}<button type="button" className="underline" onClick={() => { retryDict(wanted); retry((n) => n + 1); }}>{t("إعادة المحاولة", "Try again")}</button></p>}
      <div lang={lang} dir={dir} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label={D.ui.sector} value={v.sector ?? D.ui.notClear} />
          <Field label={D.ui.category} value={v.category ?? D.ui.notClearChoose} />
          <Field label={D.ui.subcategory} value={v.subcategory ?? "—"} />
        </div>
        {a.summary && <div className="rounded-md border border-line bg-surface p-3"><p className="text-xs font-semibold text-ink-500">{D.ui.summary}</p><p dir="auto" className="mt-1 leading-7 text-ink-800">{a.summary}</p></div>}
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-600"><span>{D.ui.completeness} · {v.band}</span><span className="num" dir="ltr">{a.completeness}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-900/10" role="progressbar" aria-valuenow={a.completeness} aria-valuemin={0} aria-valuemax={100} aria-label={D.ui.completeness}><div className={`h-full ${tone}`} style={{ width: `${a.completeness}%` }} /></div>
        </div>
        {v.warnings.length > 0 && <div role="alert" className="rounded-md border border-danger-600/40 bg-danger-50 p-3 text-danger-700"><p className="flex items-center gap-1.5 font-semibold"><ShieldAlert className="size-4 shrink-0" aria-hidden />{D.ui.sensitiveTitle}</p><ul className="mt-1 list-disc space-y-0.5 ps-5">{v.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
        {v.missing.length > 0
          ? <div><p className="flex items-center gap-1.5 text-xs font-semibold text-ink-600"><ListChecks className="size-4 shrink-0" aria-hidden />{D.ui.missingTitle}</p><ul className="mt-1 space-y-1.5">{v.missing.map((m) => <li key={m.code} className="flex gap-2"><AlertTriangle className="mt-1 size-3.5 shrink-0 text-warning-600" aria-hidden /><span>{m.label}<span className="block text-xs text-ink-500">{m.why}</span></span></li>)}</ul></div>
          : <p className="flex items-center gap-1.5 text-brand-700"><CheckCircle2 className="size-4 shrink-0" aria-hidden />{D.ui.noGaps}</p>}
        {!compact && <div><p className="text-xs font-semibold text-ink-600">{D.ui.nextTitle}</p><ol className="mt-1 list-decimal space-y-0.5 ps-5 text-ink-800">{v.next.map((n, i) => <li key={i}>{n}</li>)}</ol></div>}
        {!compact && <details className="rounded-md border border-line bg-subtle p-3"><summary className="cursor-pointer text-xs font-semibold text-ink-700">{D.ui.whyTitle}</summary><ul className="mt-2 list-disc space-y-1 ps-5 text-xs leading-6 text-ink-600">{v.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul></details>}
        <p className="text-xs leading-6 text-ink-500">{D.ui.disclosure}</p>
      </div>
    </div>
  );
}
function Field({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md border border-line bg-surface p-2.5"><p className="text-2xs font-semibold text-ink-500">{label}</p><p className="mt-0.5 font-medium text-ink-900">{value}</p></div>;
}
