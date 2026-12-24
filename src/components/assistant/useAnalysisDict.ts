"use client";

import { useCallback, useEffect, useState } from "react";
import { DICTIONARY, type Dict } from "@/lib/assistant/dictionary";
import { isAnalysisLang, isGeneratedLang } from "@/lib/translate/languages";
import { localizeAnalysisUi } from "@/server/actions/localize";

export type DictState =
  | { status: "ready"; dict: Dict }
  | { status: "loading" }
  | { status: "error"; code: string; message: string };

// Generic interface text only (never complaint text), so keeping it for the life of the page is safe and avoids a repeat request.
const loaded = new Map<string, Dict>();
const pending = new Map<string, Promise<void>>();
const failed = new Map<string, { code: string; message: string }>();

/**
 * The analysis labels for one language. The eight written-in languages are immediate and make no request. Other
 * languages are produced on the server once (and cached there); this hook asks for each at most once per page, and
 * a failure is remembered until the person presses retry, so nothing is requested in a loop.
 */
export function useAnalysisDict(lang: string | null): DictState | null {
  const [, bump] = useState(0);
  const need = !!lang && !isAnalysisLang(lang) && isGeneratedLang(lang);
  const request = useCallback((code: string) => {
    if (loaded.has(code) || pending.has(code)) return;
    failed.delete(code);
    const p = localizeAnalysisUi({ lang: code }).then((r) => {
      if (r.ok) loaded.set(code, r.dict); else failed.set(code, { code: r.code, message: r.message });
    }).catch(() => { failed.set(code, { code: "failed", message: "" }); }).finally(() => { pending.delete(code); bump((n) => n + 1); });
    pending.set(code, p);
    bump((n) => n + 1);
  }, []);
  // Runs after every render on purpose: the guards make it a no-op unless a request is really needed (first use, or retry after a failure).
  useEffect(() => { if (need && lang && !loaded.has(lang) && !pending.has(lang) && !failed.has(lang)) request(lang); });
  if (!lang) return null;
  if (isAnalysisLang(lang)) return { status: "ready", dict: DICTIONARY[lang] };
  if (!need) return null;
  const dict = loaded.get(lang);
  if (dict) return { status: "ready", dict };
  const err = failed.get(lang);
  if (err) return { status: "error", ...err };
  return { status: "loading" };
}

/** Allows another attempt after a failure (the person pressed retry). */
export function retryDict(lang: string) { failed.delete(lang); }
