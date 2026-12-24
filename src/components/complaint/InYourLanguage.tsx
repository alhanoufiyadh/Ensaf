"use client";

import { useEffect, useState } from "react";
import { Check, Languages, Loader2 } from "lucide-react";
import { useAnalysisDict } from "@/components/assistant/useAnalysisDict";
import { DICTIONARY } from "@/lib/assistant/dictionary";
import { ANALYSIS_LANGS, GENERATED_LANGS, NATIVE_NAME, dirOf, isAnalysisLang } from "@/lib/translate/languages";
import { explainRequestAction } from "@/server/actions/explain-request";
import type { Status } from "@/server/workflow/transitions";

const EVENT = "ensaf-guidance-lang";
const KEY = "ensaf.guidance.lang";
const ALL = [...ANALYSIS_LANGS, ...GENERATED_LANGS] as const;
const valid = (c: string | null): c is (typeof ALL)[number] => !!c && (ALL as readonly string[]).includes(c);

/** The guidance language: the complaint language by default, or what the person picked last (kept in this browser only). */
function useGuidanceLang(initial: string) {
  const [lang, setLang] = useState(initial);
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (valid(saved)) setLang(saved);
    const on = (e: Event) => setLang((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const choose = (c: string) => { localStorage.setItem(KEY, c); setLang(c); window.dispatchEvent(new CustomEvent(EVENT, { detail: c })); };
  return [lang, choose] as const;
}

/**
 * What the current status means, what to do next and a few reminders, in the complaint language (or the one the person
 * picks). Predefined text from the dictionaries: no translation service is called. The official text on the page is
 * never replaced.
 */
export function InYourLanguage({ status, complaintLang }: { status: Status; complaintLang: string }) {
  const [lang, choose] = useGuidanceLang(complaintLang);
  const state = useAnalysisDict(lang);
  const ready = state?.status === "ready" ? state.dict.journey : null;
  const J = ready ?? DICTIONARY[isAnalysisLang(lang) ? lang : "en"].journey;
  const shownLang = ready ? lang : isAnalysisLang(lang) ? lang : "en";
  const s = J.status[status];
  return (
    <section aria-labelledby="in-your-language" data-testid="in-your-language" dir={dirOf(shownLang)} lang={shownLang} className="rounded-lg border border-brand-600/25 bg-brand-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="in-your-language" className="flex items-center gap-2 text-base font-semibold text-ink-900"><Languages className="size-5 shrink-0 text-brand-700" aria-hidden />{J.title}</h2>
          <p className="mt-1 text-xs leading-6 text-ink-600">{J.hint}</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-ink-700">
          <span>{J.langLabel}</span>
          <select value={lang} onChange={(e) => choose(e.target.value)} className="min-h-9 rounded-md border border-line bg-surface px-2 text-sm text-ink-900" data-testid="guidance-lang">
            {ALL.map((c) => <option key={c} value={c} lang={c}>{NATIVE_NAME[c]}</option>)}
          </select>
        </label>
      </div>
      {state?.status === "loading" && <p role="status" className="mt-3 flex items-center gap-2 text-xs text-ink-600"><Loader2 className="size-4 animate-spin" aria-hidden />{DICTIONARY.en.journey.translating}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md bg-surface p-3">
          <h3 className="text-xs font-semibold text-ink-600">{J.statusHeading}</h3>
          <p className="mt-1 text-sm font-semibold text-ink-900" data-testid="guidance-status">{s.label}</p>
          <p className="mt-1 text-sm leading-7 text-ink-800">{s.meaning}</p>
        </div>
        <div className="rounded-md bg-surface p-3">
          <h3 className="text-xs font-semibold text-ink-600">{J.nextHeading}</h3>
          <p className="mt-1 text-sm leading-7 text-ink-900" data-testid="guidance-next">{s.next}</p>
        </div>
      </div>
      <h3 className="mt-4 text-xs font-semibold text-ink-600">{J.guideHeading}</h3>
      <ul className="mt-1 space-y-1 text-sm leading-7 text-ink-800">
        {[J.g1, J.g2, J.g3].map((g) => <li key={g} className="flex gap-2"><Check className="mt-2 size-3.5 shrink-0 text-brand-700" aria-hidden /><span>{g}</span></li>)}
      </ul>
    </section>
  );
}

/** Under an official request: an optional, on-demand machine translation in the guidance language. */
export function TranslateRequest({ requestId, complaintLang }: { requestId: number; complaintLang: string }) {
  const [lang] = useGuidanceLang(complaintLang);
  const state = useAnalysisDict(lang);
  const J = (state?.status === "ready" ? state.dict : DICTIONARY[isAnalysisLang(lang) ? lang : "en"]).journey;
  const shown = state?.status === "ready" || isAnalysisLang(lang) ? lang : "en";
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ lang: string; text: string } | null>(null);
  const [error, setError] = useState(false);
  const run = async () => {
    setBusy(true); setError(false);
    const r = await explainRequestAction({ requestId, lang }).catch(() => null);
    setBusy(false);
    if (r?.ok) setResult({ lang, text: r.text }); else setError(true);
  };
  return (
    <div className="mt-3" dir={dirOf(shown)} lang={shown} data-testid={`translate-request-${requestId}`}>
      {!result || result.lang !== lang ? (
        <>
          <button type="button" onClick={run} disabled={busy} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-brand-600/40 bg-surface px-3 text-sm font-medium text-brand-800 hover:bg-brand-50 disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Languages className="size-4" aria-hidden />}{busy ? J.translating : J.translateBtn}
          </button>
          <p className="mt-1 text-2xs text-ink-500">{J.consent}</p>
        </>
      ) : (
        <div className="rounded-md border border-line bg-surface p-3">
          <p className="text-2xs font-semibold text-ink-700">{J.mtLabel}</p>
          <p dir={dirOf(result.lang)} lang={result.lang} className="mt-1 whitespace-pre-line text-sm leading-7 text-ink-900" data-testid="translated-request">{result.text}</p>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-danger-700">{J.failed}</p>}
    </div>
  );
}
