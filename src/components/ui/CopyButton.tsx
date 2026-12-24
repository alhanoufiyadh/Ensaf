"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { useToast } from "@/components/ui/Toast";

/** Copies a reference number; confirms with a check mark and a toast. */
export function CopyButton({ value }: { value: string }) {
  const t = useTranslator();
  const toast = useToast();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={t(`نسخ الرقم ${value}`, `Copy ${value}`)}
      title={t("نسخ", "Copy")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          toast(t("تم نسخ الرقم المرجعي.", "Reference number copied."), "success");
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast(t("تعذّر النسخ. انسخ الرقم يدويًا.", "Couldn't copy. Please copy the number manually."), "error");
        }
      }}
      className="inline-grid size-7 cursor-pointer place-items-center rounded-md text-ink-500 hover:bg-ink-900/5 hover:text-ink-800 active:bg-ink-900/10"
    >
      {done ? <Check className="size-3.5 text-brand-600" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
    </button>
  );
}
