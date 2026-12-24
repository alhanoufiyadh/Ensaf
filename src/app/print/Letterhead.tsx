import { LogoMark } from "@/components/layout/Logo";
import { fmtDateTime } from "@/lib/format";
import type { Locale } from "@/lib/preferences";

export function Letterhead({ title, refNo, locale = "ar" }: { title: string; refNo: string; locale?: Locale }) {
  const en = locale === "en";
  return (
    <header className="mb-6 border-b-2 border-brand-800 pb-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <LogoMark className="size-10 text-brand-800" />
          <div>
            <p className="text-lg font-bold text-brand-900">{en ? "Ensaf" : "إنصاف"}</p>
            <p className="text-2xs text-ink-500">{en ? "Beneficiary complaints management platform (a fictional authority)" : "منصة إدارة شكاوى المستفيدين — جهة افتراضية"}</p>
          </div>
        </div>
        <div className="text-left text-2xs text-ink-500">
          <p className="ltr num font-semibold text-ink-800">{refNo}</p>
          <p className="num">{en ? "Printed " : "طُبع في "}{fmtDateTime(new Date(), locale)}</p>
        </div>
      </div>
      <h1 className="mt-5 text-xl font-bold text-ink-900">{title}</h1>
    </header>
  );
}

export function PrintFooter({ locale = "ar" }: { locale?: Locale }) {
  return <footer className="mt-10 border-t border-line pt-3 text-2xs text-ink-400">{locale === "en" ? "Document issued by a training model of a fictional authority. It does not represent any government body, and all data is fictional." : "مستند صادر من نموذج تدريبي لجهة افتراضية. لا يمثل أي جهة حكومية، وجميع البيانات وهمية."}</footer>;
}

export function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="grid grid-cols-[150px_1fr] gap-3 border-b border-line py-1.5 text-sm"><dt className="text-ink-500">{k}</dt><dd className="text-ink-900">{v}</dd></div>;
}

/** Shown on a copy whose labels are in a different language from the text it carries. */
export function CopyNote({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 rounded border border-line-strong bg-subtle px-3 py-2 text-xs leading-6 text-ink-700 print:bg-white">{children}</p>;
}
