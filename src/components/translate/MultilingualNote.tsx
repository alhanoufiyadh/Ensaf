import { Globe2 } from "lucide-react";

/**
 * A short note, always in Arabic and English whatever the site language, so a visitor who cannot read the interface can
 * still see that complaints may be written in their own language. It makes no claim about every language: translation
 * and analysis cover the languages listed in the privacy information.
 */
export function MultilingualNote({ className = "" }: { className?: string }) {
  return (
    <div data-testid="multilingual-note" className={`flex items-start gap-2.5 rounded-md border border-line bg-subtle px-3 py-2 text-xs leading-6 text-ink-700 ${className}`}>
      <Globe2 className="mt-1 size-4 shrink-0 text-brand-700" aria-hidden />
      <div className="min-w-0 space-y-0.5">
        <p lang="ar" dir="rtl">اكتب شكواك بلغتك: نستقبل الشكاوى بعدة لغات، وليس بالعربية والإنجليزية فقط.</p> {/* i18n-ignore: shown in both languages on purpose */}
        <p lang="en" dir="ltr">Write in your own language: complaints are accepted in many languages, not only Arabic and English.</p> {/* i18n-ignore */}
      </div>
    </div>
  );
}
