"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, XCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: ToastTone };
const Ctx = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function useToast() {
  return useContext(Ctx);
}

let seq = 0;
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const tr = useTranslator();
  const push = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++seq;
    setItems((s) => [...s, { id, message, tone }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 5000);
  }, []);
  // Toasts that survive a full navigation (set before router.push)
  useEffect(() => {
    const pending = sessionStorage.getItem("ensaf_toast");
    if (pending) {
      sessionStorage.removeItem("ensaf_toast");
      const { message, tone } = JSON.parse(pending);
      push(message, tone);
    }
  }, [push]);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-start sm:ps-6">
        {items.map((t) => {
          const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? XCircle : Info;
          return (
            <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm shadow-pop">
              <Icon className={cn("mt-0.5 size-4 shrink-0", t.tone === "success" ? "text-brand-600" : t.tone === "error" ? "text-danger-600" : "text-info-600")} strokeWidth={1.9} />
              <p className="flex-1 leading-relaxed text-ink-800">{t.message}</p>
              <button aria-label={tr("إغلاق التنبيه", "Dismiss notification")} className="text-ink-400 hover:text-ink-700" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))}>
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
