"use client";

import { useState } from "react";
import { useTranslator } from "@/components/layout/Preferences";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/preferences";

const LANGS: { id: Locale; label: string }[] = [
  { id: "ar", label: "العربية" }, // i18n-ignore: language names are shown in their own language on purpose
  { id: "en", label: "English" },
];

/**
 * The platform user guide. Nothing downloads until the visitor presses play (preload="none"), nothing autoplays,
 * and subtitles are an optional track the visitor turns on from the player's own CC control.
 */
export function GuidePlayer({ initial }: { initial: Locale }) {
  const t = useTranslator();
  const [lang, setLang] = useState<Locale>(initial);
  return (
    <div>
      <div role="group" aria-label={t("لغة الفيديو", "Video language")} className="mb-4 inline-flex rounded-lg border border-line bg-surface p-1">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            lang={l.id}
            aria-pressed={lang === l.id}
            onClick={() => setLang(l.id)}
            className={cn("min-h-10 rounded-md px-4 text-sm font-semibold transition-colors", lang === l.id ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-canvas")}
          >{l.label}</button>
        ))}
      </div>
      <video
        key={lang}
        data-testid="guide-video"
        className="aspect-video w-full rounded-xl border border-line bg-black"
        controls
        playsInline
        preload="none"
        poster={`/user-guide/poster-${lang}.jpg`}
        lang={lang}
        dir={lang === "ar" ? "rtl" : "ltr"}
        aria-label={lang === "ar" ? "دليل استخدام المنصة" : "Ensaf user guide"} // i18n-ignore: follows the video's own language
      >
        <source src={`/user-guide/guide-${lang}.mp4`} type="video/mp4" />
        <track kind="subtitles" src={`/user-guide/subtitles-${lang}.vtt`} srcLang={lang} label={lang === "ar" ? "العربية" : "English"} />{/* i18n-ignore */}
        <a href={`/user-guide/guide-${lang}.mp4`}>{t("نزّل الفيديو", "Download the video")}</a>
      </video>
      <p className="mt-3 text-sm text-ink-600">{t("الترجمة النصية اختيارية: فعّلها من زر CC في المشغّل.", "Subtitles are optional: turn them on with the CC button in the player.")}</p>
    </div>
  );
}
