"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { dirOf } from "@/lib/translate/languages";
import { cn } from "@/lib/cn";

const TARGET_NAME = { ar: "العربية", en: "English" } as const; // i18n-ignore: each language is named in itself
/**
 * For complaints whose beneficiary approved a machine translation: shows the translated text and the original side by
 * side as two views, with the language, target and approval date. The translation is a convenience that the beneficiary
 * reviewed; it has not been verified by anyone else, so the original stays the record of what was written.
 */
export function ComplaintTextToggle({ original, translated, originalLanguage, target, translatedAt }: {
  original: { subject: string | null; description: string }; translated: { subject: string; description: string };
  originalLanguage: string; target: "ar" | "en"; translatedAt: string | null;
}) {
  const t = useTranslator();
  const [view, setView] = useState<"translation" | "original">("translation");
  const showing = view === "original" ? original : translated;
  return (
    <div className="mt-1.5 rounded-md border border-line bg-surface p-3" data-testid="complaint-text-toggle">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={t("عرض نص الشكوى", "Complaint text view")} className="inline-flex rounded-md border border-line-strong bg-canvas p-0.5 text-xs font-semibold">
          {(["translation", "original"] as const).map((v) => (
            <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)}
              className={cn("min-h-8 rounded px-3 focus-visible:outline-2 focus-visible:outline-brand-600", view === v ? "bg-brand-700 text-white" : "text-ink-700 hover:bg-subtle")}>
              {v === "original" ? t("النص الأصلي", "Original") : t("الترجمة المعتمدة", "Approved translation")}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-2xs font-medium text-ink-700"><Languages className="size-3.5" aria-hidden />
          {view === "original" ? <>{t("اللغة الأصلية", "Original language")}: <bdi>{originalLanguage}</bdi></> : <>{t("مترجم إلى", "Translated into")}: <bdi>{TARGET_NAME[target]}</bdi></>}
        </span>
      </div>
      <div dir={view === "original" ? "auto" : dirOf(target)} lang={view === "original" ? undefined : target} data-testid={view === "original" ? "original-text" : "translated-text"} className="mt-2">
        {showing.subject && <p dir={view === "original" ? "auto" : dirOf(target)} className="text-start font-semibold text-ink-900">{showing.subject}</p>}
        <p dir={view === "original" ? "auto" : dirOf(target)} className="mt-1 whitespace-pre-line text-start text-sm leading-7 text-ink-900">{showing.description}</p>
      </div>
      <p className="mt-2 text-2xs leading-5 text-ink-600">
        {t("ترجمة آلية راجعها المستفيد ووافق عليها", "A machine translation that the beneficiary reviewed and approved")}{translatedAt ? <> · <bdi>{translatedAt}</bdi></> : null}. {t("لم يتحقق منها مترجم أو باحث؛ يبقى النص الأصلي هو المرجع.", "No translator or researcher has verified it; the original text remains the record.")}
      </p>
    </div>
  );
}
