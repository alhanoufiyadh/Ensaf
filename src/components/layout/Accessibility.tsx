"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { translator, type Locale } from "@/lib/preferences";

const defaults = { font: 0, contrast: false, grayscale: false, motion: false, spacing: false, highlight: false };
type Settings = typeof defaults;
type Toggle = Exclude<keyof Settings, "font">;
const Context = createContext({ settings: defaults, setSettings: (_: Settings) => {} });
const STORAGE = "ensaf.accessibility";

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "{}");
      setSettings({
        font: Number.isInteger(saved?.font) ? Math.max(0, Math.min(3, saved.font)) : 0,
        contrast: saved?.contrast === true, grayscale: saved?.grayscale === true,
        // Until the visitor chooses, follow the operating system's reduced-motion setting.
        motion: typeof saved?.motion === "boolean" ? saved.motion : window.matchMedia("(prefers-reduced-motion: reduce)").matches, spacing: saved?.spacing === true, highlight: saved?.highlight === true,
      });
    } catch { /* Storage can be disabled. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    root.dataset.reduceMotion = String(settings.motion);
    root.dataset.highContrast = String(settings.contrast);
    root.dataset.grayscale = String(settings.grayscale);
    root.dataset.textSpacing = String(settings.spacing);
    root.dataset.highlightControls = String(settings.highlight);
    root.style.setProperty("--ensaf-font-size", `${100 + settings.font * 10}%`);
    try { localStorage.setItem(STORAGE, JSON.stringify(settings)); } catch { /* Keep settings for the current visit. */ }
  }, [settings, loaded]);
  return <Context.Provider value={{ settings, setSettings }}>{children}</Context.Provider>;
}

export function AccessibilityTools({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { settings, setSettings } = useContext(Context);
  const menu = useRef<HTMLDetailsElement>(null);
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    setSupported("speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) menu.current?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  const rows: [Toggle, string][] = [
    ["contrast", t("تباين عالٍ", "High contrast")], ["grayscale", t("تدرّج رمادي", "Grayscale")],
    ["motion", t("إيقاف الحركة والرسوم المتحركة", "Stop motion and animations")], ["spacing", t("تباعد النص", "Text spacing")],
    ["highlight", t("إبراز عناصر التفاعل", "Highlight controls")],
  ];
  const read = () => {
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const text = window.getSelection()?.toString().trim() || document.querySelector("main")?.innerText.trim();
    if (!text) return;
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 3000));
    utterance.lang = locale === "ar" ? "ar-SA" : "en";
    utterance.onend = utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  return <details ref={menu} className="relative no-print" onKeyDown={(event) => {
    if (event.key !== "Escape" || !menu.current?.open) return;
    menu.current.open = false;
    menu.current.querySelector("summary")?.focus();
  }}>
    <summary aria-label={t("أدوات إمكانية الوصول", "Accessibility tools")}
      title={t("أدوات إمكانية الوصول", "Accessibility tools")}
      className="flex h-9 min-w-9 cursor-pointer list-none items-center justify-center gap-1.5 rounded-md px-2 text-ink-700 hover:bg-subtle active:bg-ink-900/10">
      <UniversalAccessIcon className="size-[18px]" />
      <span className="hidden text-xs font-medium xl:inline">{t("إمكانية الوصول", "Accessibility")}</span>
    </summary>
    <div className="absolute end-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-lg border border-line bg-surface p-3 shadow-pop">
      <p className="text-sm font-semibold">{t("إمكانية الوصول", "Accessibility")}</p>
      <div className="my-2 flex items-center justify-between gap-1 text-xs">
        <button className="min-h-8 rounded border border-line px-2 disabled:opacity-50" type="button" disabled={settings.font === 0}
          aria-label={t("تصغير الخط", "Decrease font size")} onClick={() => setSettings({ ...settings, font: settings.font - 1 })}>A−</button>
        <output aria-live="polite">{100 + settings.font * 10}%</output>
        <button className="min-h-8 rounded border border-line px-2 disabled:opacity-50" type="button" disabled={settings.font === 3}
          aria-label={t("تكبير الخط", "Increase font size")} onClick={() => setSettings({ ...settings, font: settings.font + 1 })}>A+</button>
      </div>
      <ul className="space-y-0.5">
        {rows.map(([key, label]) => <li key={key}>
          <button type="button" role="switch" aria-checked={settings[key]} onClick={() => setSettings({ ...settings, [key]: !settings[key] })}
            className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-3 rounded px-1 text-start text-sm hover:bg-subtle">
            <span>{label}</span>
            <span aria-hidden className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${settings[key] ? "bg-brand-700" : "bg-ink-900/20"}`}>
              <span className={`absolute size-4 rounded-full bg-white shadow transition-transform ${settings[key] ? "translate-x-[18px] rtl:-translate-x-[18px]" : "translate-x-0.5 rtl:-translate-x-0.5"}`} />
            </span>
          </button>
        </li>)}
      </ul>
      {supported && <button type="button" className="min-h-8 text-start text-sm text-brand-700" onClick={read}>{speaking ? t("إيقاف القراءة", "Stop reading") : t("قراءة النص", "Read text aloud")}</button>}
      <button type="button" className="mt-1 block min-h-8 text-start text-sm text-brand-700" onClick={() => { window.speechSynthesis?.cancel(); setSpeaking(false); setSettings({ ...defaults, motion: window.matchMedia("(prefers-reduced-motion: reduce)").matches }); }}>{t("إعادة ضبط الأدوات", "Reset accessibility tools")}</button>
    </div>
  </details>;
}

/** Universal access symbol: a person with open arms inside a circle (not a wheelchair). */
function UniversalAccessIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="7" r="1.4" fill="currentColor" stroke="none" />
      <path d="M7 9.5c1.7.5 3.3.8 5 .8s3.3-.3 5-.8" />
      <path d="M12 10.3v3.4" />
      <path d="m9.5 18 2.5-4.3 2.5 4.3" />
    </svg>
  );
}
