"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/layout/Preferences";
import { PHRASES, GLYPHS } from "@/lib/landing/phrases";
import { ANALYSIS_LANGS, GENERATED_LANGS, NATIVE_NAME } from "@/lib/translate/languages";

const STEP_MS = 3200;
const NAMES = [...ANALYSIS_LANGS, ...GENERATED_LANGS].map((c) => ({ code: c, name: NATIVE_NAME[c] }));

/** True when the person (or their system) asked for less motion. */
function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(q.matches || document.documentElement.dataset.reduceMotion === "true");
    read();
    q.addEventListener("change", read);
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-reduce-motion"] });
    return () => { q.removeEventListener("change", read); mo.disconnect(); };
  }, []);
  return reduced;
}

/**
 * The "your language is no barrier" statement, as large typography with no box around it. One line cycles through the
 * languages the platform reads; behind it drift letters of several writing systems, and a slow band of language names
 * runs underneath. With reduced motion (the system setting, or "Stop motion and animations" in the accessibility menu), nothing moves: every phrase is shown at once instead.
 * All text is written in advance, and no request is made.
 */
export function LanguageStory({ title, sub, subOther, cta, eyebrow }: { title: string; sub: string; subOther: string; cta: string; eyebrow: string }) {
  const locale = useLocale();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [i, setI] = useState(0);
  const root = useRef<HTMLElement>(null);
  const still = reduced; // reduced motion: static composition
  // The first phrase is the site language, so the page opens in a language the visitor already reads.
  const order = [...PHRASES].sort((a, b) => (a.code === locale ? -1 : b.code === locale ? 1 : 0));
  useEffect(() => {
    const el = root.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (still || !visible) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % order.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [still, visible, order.length]);
  const cur = order[i];

  return (
    <section ref={root} id="languages" data-testid="multilingual-callout" aria-labelledby="lang-title" className="lang-story relative isolate overflow-hidden">
      <div className="lang-glyphs" aria-hidden>
        {GLYPHS.map((g, n) => <span key={g.code} lang={g.code} className={`lang-glyph lang-glyph-${n}`}>{g.ch}</span>)}
      </div>
      <div className="mx-auto max-w-6xl px-5 py-16 text-center sm:py-24">
        <p className="eyebrow">{eyebrow}</p>
        {/* The accessible heading is the site-language sentence; the moving text beside it is decoration. */}
        <h2 id="lang-title" className="mt-4">
          <span className="sr-only">{title}</span>
          {still ? (
            <span aria-hidden className="lang-still">
              {order.map((p) => <span key={p.code} lang={p.code} dir={p.dir} className={p.code === locale ? "lang-still-main" : undefined}>{p.text}</span>)}
            </span>
          ) : (
            <span aria-hidden className="lang-phrase-wrap">
              <span key={cur.code} lang={cur.code} dir={cur.dir} className="lang-phrase">{cur.text}</span>
            </span>
          )}
        </h2>
        {!still && (
          <div className="mt-3 flex items-center justify-center gap-3 text-sm text-ink-600" aria-hidden>
            <span lang={cur.code} className="lang-tag">{NATIVE_NAME[cur.code as keyof typeof NATIVE_NAME]}</span>
          </div>
        )}
        <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-ink-700 sm:text-lg">{sub}</p>
        <p className="mx-auto mt-1 max-w-2xl text-sm leading-7 text-ink-600" lang={locale === "ar" ? "en" : "ar"} dir={locale === "ar" ? "ltr" : "rtl"}>{subOther}</p>
        <div className="mt-6 flex items-center justify-center gap-4">
          <a href="#assistant" className="lang-cta">{cta}</a>
        </div>
      </div>
      {/* The languages the platform reads, each written in itself. The list is read once; the second copy only makes the band loop. */}
      <div className="lang-band" data-still={still ? "true" : undefined}>
        <ul className="lang-band-row">{NAMES.map((n) => <li key={n.code} lang={n.code}>{n.name}</li>)}</ul>
        {!still && <ul className="lang-band-row" aria-hidden>{NAMES.map((n) => <li key={n.code} lang={n.code}>{n.name}</li>)}</ul>}
      </div>
    </section>
  );
}
