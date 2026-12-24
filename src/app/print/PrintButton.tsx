"use client";
import { Printer } from "lucide-react";
import { usePathname } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { useTranslator } from "@/components/layout/Preferences";

/** Print button plus a switch between the Arabic and English copy of the same document. */
export function PrintButton() {
  const t = useTranslator();
  const path = usePathname();
  return (
    <>
      <span className="inline-flex items-center gap-1 text-xs text-ink-600">{t("لغة المستند:", "Document language:")}
        <a href={`${path}?lang=ar`} className="rounded px-2 py-1 font-semibold underline-offset-2 hover:underline">العربية</a>{/* i18n-ignore */}
        <a href={`${path}?lang=en`} className="rounded px-2 py-1 font-semibold underline-offset-2 hover:underline">English</a>
      </span>
      <button type="button" onClick={() => window.print()} className={buttonClass("primary", "sm")}><Printer className="size-4" /> {t("طباعة / حفظ PDF", "Print / Save PDF")}</button>
    </>
  );
}
