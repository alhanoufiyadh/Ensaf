"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Languages, Loader2, TriangleAlert } from "lucide-react";
import { useLocale } from "@/components/layout/Preferences";
import { useAnalysisDict } from "@/components/assistant/useAnalysisDict";
import { DICTIONARY } from "@/lib/assistant/dictionary";
import { detectLanguage } from "@/lib/translate/detect";
import { revalidate, NO_WARNINGS } from "@/lib/translate/revalidate";
import { ANALYSIS_LANGS, GENERATED_LANGS, NATIVE_NAME, dirOf, hasNativeName, isAnalysisLang } from "@/lib/translate/languages";
import { translateAction } from "@/server/actions/translate";
import { cn } from "@/lib/cn";

type Target = "ar" | "en";
type Result = { text: string; title?: string; target: Target; lang: string | null; srcText: string; srcTitle: string; approved: boolean; at: string; fellBack: boolean };

export type TranslationState = {
  /** The translation, read together with the original by the complaint analysis (empty when there is none). */
  analysisExtra: string;
  /** Language of the original text (detected or corrected by the beneficiary). */
  sourceLang: string | null;
  /** A translation exists that is neither approved nor discarded (form mode only). */
  pending: boolean;
  /** The approved translation, form mode only. */
  approved: { text: string; title?: string; target: Target; lang: string | null; at: string } | null;
  /** Serialised state for draft saving (form mode only). */
  persist: string | null;
};
export const NO_TRANSLATION: TranslationState = { analysisExtra: "", sourceLang: null, pending: false, approved: null, persist: null };

const TARGET_NAME = { ar: "العربية", en: "English" } as const; // i18n-ignore: each language is named in itself
const ACK_KEY = "ensaf.translate.ack";

function restore(initial: string | null | undefined): { result: Result; target: Target; override: string } | null {
  if (!initial) return null;
  try {
    const j = JSON.parse(initial);
    if (j?.v !== 1 || (j.target !== "ar" && j.target !== "en") || typeof j.text !== "string" || typeof j.srcText !== "string") return null;
    const result: Result = { text: j.text, title: typeof j.title === "string" ? j.title : undefined, target: j.target, lang: typeof j.lang === "string" ? j.lang : null, srcText: j.srcText, srcTitle: String(j.srcTitle ?? ""), approved: j.approved === true, at: String(j.at ?? ""), fellBack: false };
    return { result, target: j.target, override: typeof j.override === "string" ? j.override : "" };
  } catch { return null; }
}

/**
 * Optional translation controls under a complaint text area. The language of the text is detected locally and can be
 * corrected; the target (Arabic or English) is never preselected, and nothing is sent until the person presses Translate.
 * In `form` mode the translation must be approved or discarded before the complaint can be submitted, and the original is
 * never replaced: it stays in the form's own fields.
 */
export function TranslatePanel({ mode, text, title, initial, onChange }: { mode: "demo" | "form"; text: string; title?: string; initial?: string | null; onChange: (s: TranslationState) => void }) {
  const locale = useLocale();
  const uid = useId();
  const restored = useRef(restore(mode === "form" ? initial : null)).current;
  const [target, setTarget] = useState<Target | null>(restored?.target ?? null);
  const [override, setOverride] = useState(restored?.override ?? ""); // "" means automatic detection
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(restored?.result ?? null);
  const [edited, setEdited] = useState(restored?.result.text ?? "");
  const [editedTitle, setEditedTitle] = useState(restored?.result.title ?? "");
  const [view, setView] = useState<"original" | "translation">("translation");
  const [consent, setConsent] = useState(false);
  const lock = useRef(false);
  const [copied, setCopied] = useState<"text" | "title" | null>(null);
  /** Copies the translation as it stands now (including the person's edits), not the first machine version. No request is made. */
  async function copyTranslation(which: "text" | "title" = "text") {
    const value = which === "title" ? editedTitle : edited;
    try { await navigator.clipboard.writeText(value); }
    catch {
      const ta = document.createElement("textarea"); ta.value = value; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* nothing more to try */ } ta.remove();
    }
    setCopied(which);
    window.setTimeout(() => setCopied(null), 2000);
  }
  const ticket = useRef(0);

  const detected = text.trim().length >= 4 ? detectLanguage(text) : null;
  const lang = override || detected?.code || null;
  // The whole panel (controls, notice, status, warnings, errors, accessibility labels) is shown in ONE language: the language of the
  // complaint when it is a supported one other than Arabic or English, otherwise the site language. The language the text is translated
  // INTO is a separate choice and only the translated text itself is in it. Languages without a written dictionary use the same
  // cached, generated dictionary as the analysis panel (no extra request); until it is ready the site language is shown.
  const wanted = lang && lang !== "ar" && lang !== "en" ? lang : null;
  const generated = useAnalysisDict(wanted);
  const interfaceLang: "ar" | "en" = locale === "en" ? "en" : "ar";
  const plang: string = wanted && isAnalysisLang(wanted) ? wanted : wanted && generated?.status === "ready" ? wanted : interfaceLang;
  const P = (isAnalysisLang(plang) ? DICTIONARY[plang] : generated?.status === "ready" ? generated.dict : DICTIONARY[interfaceLang]).panel;
  const pDir = dirOf(plang);
  const uncertain = !override && !!detected && detected.confidence === "low";
  // Enough letters to judge but no language recognised: say so plainly (this is not a translation error) and let the person choose.
  const unknown = !override && !detected && (text.match(/\p{L}/gu)?.length ?? 0) >= 12;
  const langName = (code: string) => (hasNativeName(code) ? NATIVE_NAME[code] : (() => { try { return new Intl.DisplayNames([plang], { type: "language" }).of(code) ?? code; } catch { return code; } })());
  const srcTitle = title ?? "";
  const stale = !!result && (result.srcText !== text || result.srcTitle !== srcTitle);
  const approved = !!result && result.approved && !stale;

  // Whatever the person edits or retypes invalidates an earlier approval.
  useEffect(() => { if (result && result.approved && (stale || edited !== result.text || (result.title !== undefined && editedTitle !== result.title))) setResult({ ...result, approved: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stale, edited, editedTitle]);

  useEffect(() => {
    const state: TranslationState = !result ? { ...NO_TRANSLATION, sourceLang: lang } : {
      analysisExtra: [result.title ? editedTitle : "", edited].filter(Boolean).join("\n"),
      sourceLang: lang,
      pending: mode === "form" && !approved,
      approved: mode === "form" && approved ? { text: edited.trim(), title: result.title !== undefined ? editedTitle.trim() : undefined, target: result.target, lang: result.lang, at: result.at } : null,
      persist: mode === "form" ? JSON.stringify({ v: 1, target: result.target, lang: result.lang, text: edited, title: result.title !== undefined ? editedTitle : undefined, srcText: result.srcText, srcTitle: result.srcTitle, approved, at: result.at, override }) : null,
    };
    onChange(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, edited, editedTitle, approved, lang, mode, override]);

  async function run() {
    if (!target || lock.current) return; // one request at a time, however often the button is pressed
    lock.current = true;
    const mine = ++ticket.current;
    setBusy(true); setError(null); setConsent(false);
    try {
      const r = await translateAction({ text, title: mode === "form" && srcTitle.trim() ? srcTitle : undefined, target, mode, source: lang });
      if (mine !== ticket.current) return;
      if (!r.ok) { setError({ invalid: P.errInvalid, same: P.same, rate: P.errRate, quota: P.errQuota, unavailable: P.errUnavailable, timeout: P.errTimeout, failed: P.errFailed, auth: P.errAuth }[r.code]); return; }
      setResult({ text: r.text, title: r.title, target, lang, srcText: text, srcTitle, approved: false, at: new Date().toISOString(), fellBack: r.fellBack });
      setEdited(r.text); setEditedTitle(r.title ?? ""); setView("translation");
    } catch {
      if (mine === ticket.current) setError(P.netError);
    } finally { lock.current = false; if (mine === ticket.current) setBusy(false); }
  }
  function start() {
    if (!target || busy) return;
    let ack = false; try { ack = localStorage.getItem(ACK_KEY) === "1"; } catch { /* private mode: ask each time */ }
    if (!ack) { setConsent(true); return; }
    void run();
  }
  function accept() { try { localStorage.setItem(ACK_KEY, "1"); } catch { /* ignore */ } void run(); }
  function discard() { ticket.current++; lock.current = false; setResult(null); setError(null); setBusy(false); setEdited(""); setEditedTitle(""); }

  const same = !!target && !!lang && lang === target && !uncertain;
  const canTranslate = !!target && text.trim().length >= 4 && !busy && !same;
  // Warnings follow the text as it stands: fixing the translation (or the title) removes the warning it caused, with no request.
  const w = useMemo(() => result ? revalidate({ srcText: result.srcText, srcTitle: result.srcTitle, text: edited, title: result.title !== undefined ? editedTitle : undefined, target: result.target, lang: result.lang }) : NO_WARNINGS, [result, edited, editedTitle]);
  const tDir = result ? dirOf(result.target) : "ltr";

  return (
    <div className="mt-2 text-sm" dir={pDir} lang={plang} data-testid={`translate-${mode}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700"><Languages className="size-4 text-ink-500" aria-hidden />{P.into}</span>
        <fieldset className="flex items-center gap-1.5" aria-label={P.group}>
          {([["ar", "العربية"], ["en", "English"]] as const).map(([code, label]) => ( // i18n-ignore: each option is written in its own language on purpose
            <label key={code} className={cn("inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600", target === code ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface text-ink-700 hover:bg-subtle")}>
              <input type="radio" name={`${uid}-target`} value={code} checked={target === code} onChange={() => { setTarget(code); setError(null); }} className="sr-only" />
              {target === code && <Check className="size-3.5" aria-hidden />}
              <span lang={code} dir={code === "ar" ? "rtl" : "ltr"}>{label}</span>
            </label>
          ))}
        </fieldset>
        <button type="button" onClick={start} disabled={!canTranslate} aria-busy={busy}
          className="inline-flex min-h-9 min-w-24 items-center justify-center gap-1.5 rounded-md bg-brand-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-ink-600">
          {busy ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <Languages className="size-3.5" aria-hidden />}
          {busy ? P.translating : result ? P.retranslate : P.translate}
        </button>
      </div>

      {(detected || override || unknown) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-2xs text-ink-600">
          <span className={cn("rounded-full px-2.5 py-1 font-medium", uncertain ? "bg-warning-50 text-warning-700" : "bg-ink-900/[0.06] text-ink-700")}>
            {unknown ? P.langUnknown : override ? P.langSetByYou : uncertain ? (detected?.mixed ? P.langMixed : P.langUncertain) : P.langDetected} {!unknown && <bdi>{lang ? langName(lang) : "—"}</bdi>}
          </span>
          <label className="inline-flex items-center gap-1.5">
            <span>{P.correctLang}</span>
            <select value={override} onChange={(e) => { setOverride(e.target.value); setError(null); }} aria-label={P.correctLangAria}
              className="min-h-8 rounded-md border border-line-strong bg-surface px-1.5 text-xs text-ink-800 focus-visible:outline-2 focus-visible:outline-brand-600">
              <option value="">{P.auto}</option>
              {[...ANALYSIS_LANGS, ...GENERATED_LANGS].map((c) => <option key={c} value={c} lang={c}>{NATIVE_NAME[c]}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">{busy ? P.translating : ""}</p>

      {consent && (
        <div role="group" aria-label={P.noticeTitle} className="mt-3 rounded-lg border border-line-strong bg-subtle p-3 text-xs leading-6 text-ink-800">
          <p className="font-semibold text-ink-900">{P.noticeTitle}</p>
          <p>{P.notice} <Link href="/privacy" target="_blank" rel="noopener" className="underline">{P.privacy}</Link></p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={accept} className="min-h-9 rounded-md bg-brand-700 px-3 font-semibold text-white hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">{P.agree}</button>
            <button type="button" onClick={() => setConsent(false)} className="min-h-9 rounded-md border border-line-strong bg-surface px-3 font-semibold text-ink-800 hover:bg-subtle">{P.cancel}</button>
          </div>
        </div>
      )}
      {same && <p className="mt-2 text-xs text-ink-600">{P.same}</p>}
      {error && <p role="alert" className="mt-2 flex items-start gap-1.5 rounded-md bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />{error}</p>}

      {result && (
        <div className={cn("mt-3 rounded-lg border p-3", view === "translation" ? "border-brand-600/50 bg-brand-50/40" : "border-line bg-canvas")}>
          {stale && (
            <p role="alert" className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700"><TriangleAlert className="size-3.5 shrink-0" aria-hidden />{P.stale}</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label={P.viewLabel} className="inline-flex rounded-md border border-line-strong bg-surface p-0.5 text-xs font-semibold">
              {(["original", "translation"] as const).map((v) => (
                <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={cn("min-h-8 rounded px-3 focus-visible:outline-2 focus-visible:outline-brand-600", view === v ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-subtle")}>
                  {v === "original" ? P.tabOriginal : P.tabTranslation}
                </button>
              ))}
            </div>
            <span className="text-2xs font-medium text-ink-700">{P.machine}</span>
            {view === "translation" && edited.trim() && (
              <button type="button" onClick={() => copyTranslation("text")} data-testid="copy-translation" className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-semibold text-ink-800 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                {copied === "text" ? <Check className="size-3.5 text-brand-700" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied === "text" ? P.copied : P.copy}
              </button>
            )}
            {view === "translation" && result.title !== undefined && editedTitle.trim() && (
              <button type="button" onClick={() => copyTranslation("title")} data-testid="copy-title" className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-semibold text-ink-800 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                {copied === "title" ? <Check className="size-3.5 text-brand-700" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied === "title" ? P.copied : P.copyTitle}
              </button>
            )}
            <span className="sr-only" role="status" aria-live="polite">{copied ? P.copied : ""}</span>
          </div>
          <p className="mt-2 text-2xs font-semibold text-ink-600">
            {view === "original" ? <>{P.srcLabel} · <bdi>{result.lang ? langName(result.lang) : "—"}</bdi> · {P.readOnly}</> : <>{P.translationInto} <bdi>{TARGET_NAME[result.target]}</bdi> · {P.editable}</>}
          </p>
          {view === "original" ? (
            <div dir="auto" className="mt-1.5 max-h-56 overflow-auto rounded-md border border-line bg-surface p-2.5 text-sm leading-7 text-ink-800" tabIndex={0}>
              {result.srcTitle && <p dir="auto" className="mb-1 font-semibold">{result.srcTitle}</p>}
              <p dir="auto" className="whitespace-pre-line">{result.srcText}</p>
            </div>
          ) : (
            <div className="mt-1.5 space-y-2">
              {result.title !== undefined && <input dir={tDir} lang={result.target} value={editedTitle} onChange={(e) => setEditedTitle(e.target.value)} maxLength={150} aria-label={P.titleAria} className="min-h-10 w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand-600" />}
              <textarea dir={tDir} lang={result.target} value={edited} onChange={(e) => setEdited(e.target.value)} rows={5} maxLength={3000} aria-label={P.textAria} className="w-full rounded-md border border-line-strong bg-surface p-2.5 text-sm leading-7 focus-visible:outline-2 focus-visible:outline-brand-600" />
            </div>
          )}
          {!stale && (
            <ul className="mt-2 space-y-1 text-xs font-medium text-warning-700">
              {w.n.length > 0 && <Warn>{P.wNumbers}: <bdi dir="ltr" className="num">{w.n.join(" · ")}</bdi></Warn>}
              {w.names.length > 0 && <Warn>{P.wNames} <bdi dir="ltr">{w.names.join(" · ")}</bdi></Warn>}
              {w.stray.length > 0 && <Warn>{P.wStray} <bdi dir="ltr">{w.stray.join(" · ")}</bdi></Warn>}
              {w.refund && <Warn>{P.wRefund}</Warn>}
              {w.len === "short" && <Warn>{P.wShort}</Warn>}
              {w.partial && <Warn>{P.wPartial}</Warn>}
              {w.tStray.length > 0 && <Warn>{P.wTitleStray} <bdi dir="ltr">{w.tStray.join(" · ")}</bdi></Warn>}
              {w.tPartial && <Warn>{P.wTitlePartial}</Warn>}
              {w.tShort && <Warn>{P.wTitleShort}</Warn>}
              {w.id.length > 0 && <Warn>{P.wMasked}</Warn>}
            </ul>
          )}
          {result.fellBack && <p className="mt-2 text-2xs text-ink-600">{P.backup}</p>}
          {mode === "form" ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <label className={cn("flex items-start gap-2 text-xs font-medium text-ink-800", stale ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
                <input type="checkbox" checked={approved} disabled={stale || !edited.trim()} onChange={(e) => setResult(result && { ...result, approved: e.target.checked })} className="mt-0.5 size-4 accent-brand-700" />
                <span>{P.approve}</span>
              </label>
              <button type="button" onClick={discard} className="min-h-8 text-xs text-ink-700 underline focus-visible:outline-2 focus-visible:outline-brand-600">{P.discard}</button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-2xs text-ink-600">{P.demoNote}</p>
              <button type="button" onClick={discard} className="min-h-8 text-xs text-ink-700 underline">{P.hide}</button>
            </div>
          )}
        </div>
      )}
      {mode === "form" && result && !approved && !stale && <p className="mt-2 text-xs font-medium text-warning-700">{P.approveFirst}</p>}
    </div>
  );
}

function Warn({ children }: { children: React.ReactNode }) {
  return <li className="flex items-start gap-1.5"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span>{children}</span></li>;
}
