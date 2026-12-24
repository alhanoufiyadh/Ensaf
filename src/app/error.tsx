"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useTranslator } from "@/components/layout/Preferences";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslator();
  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-warning-50 text-warning-600"><AlertTriangle className="size-6" strokeWidth={1.6} aria-hidden /></div>
        <h1 className="text-2xl font-bold">{t("حدث خطأ غير متوقع", "Something went wrong")}</h1>
        <p className="mt-2 text-sm text-ink-500">{t("لم نتمكن من عرض هذه الصفحة. لم تُفقد أي بيانات محفوظة. حاول مرة أخرى.", "We could not show this page. No saved data was lost. Please try again.")}</p>
        <Button onClick={reset} className="mt-6">{t("إعادة المحاولة", "Try again")}</Button>
      </div>
    </main>
  );
}
