"use client";

import { useEffect, useId, useState } from "react";

type SectionLink = { id: string; label: string };

export function LandingNavigation({ sections, label }: { sections: SectionLink[]; label: string }) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    let pending = 0;
    const update = () => {
      const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      const line = header + Math.min(135, window.innerHeight * 0.2);
      const reached = sections.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      setActive(atEnd ? sections.at(-1)?.id : reached.at(-1)?.id);
    };
    const schedule = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => { cancelAnimationFrame(pending); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [sections]);

  return <nav aria-label={label} className="landing-nav flex gap-1 text-sm text-ink-700 sm:justify-center">
    {sections.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined} className="landing-nav-link">{label}</a>)}
  </nav>;
}

export function LandingFaq({ questions }: { questions: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number>();
  const baseId = useId();
  return <div className="mt-5 divide-y divide-line rounded-lg border border-line bg-surface">
    {questions.map(({ q, a }, index) => {
      const active = open === index;
      const id = `${baseId}-${index}`;
      return <div key={q} className="faq-row" data-open={active}>
        <h3><button type="button" id={`${id}-button`} aria-expanded={active} aria-controls={id}
          onClick={() => setOpen(active ? undefined : index)} className="faq-question flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-start sm:px-5">
          {q}<svg viewBox="0 0 16 16" className="faq-icon size-4 shrink-0" stroke="currentColor" strokeWidth="1.5" aria-hidden><line x1="2" y1="8" x2="14" y2="8" /><line x1="8" y1="2" x2="8" y2="14" /></svg>
        </button></h3>
        <div id={id} aria-labelledby={`${id}-button`} inert={!active} aria-hidden={!active} className="faq-answer">
          <div className="min-h-0 overflow-hidden"><p className="px-4 pb-4 text-sm leading-7 text-ink-700 sm:px-5">{a}</p></div>
        </div>
      </div>;
    })}
  </div>;
}
