"use client";
import { useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useTranslator } from "@/components/layout/Preferences";
import { useToast } from "@/components/ui/Toast";
import type { ChecklistItem } from "@/lib/checklists";

/** Checklist saved on every change; reverts the item and shows a toast if saving fails. */
export function Checklist({ items, initial, save, disabled, label }: { items: ChecklistItem[]; initial: string[]; save: (done: string[]) => Promise<{ ok: boolean }>; disabled?: boolean; label: string }) {
  const t = useTranslator();
  const toast = useToast();
  const [done, setDone] = useState<string[]>(initial);
  // Latest list, so quick successive clicks build on each other rather than on a stale render.
  const latest = useRef<string[]>(initial);
  const [pending, start] = useTransition();
  const toggle = (key: string) => {
    const before = latest.current;
    const next = before.includes(key) ? before.filter((k) => k !== key) : [...before, key];
    latest.current = next;
    setDone(next);
    start(async () => {
      const r = await save(next).catch(() => ({ ok: false }));
      if (!r.ok) {
        latest.current = latest.current.includes(key) === next.includes(key) ? before : latest.current;
        setDone(latest.current);
        toast(t("تعذّر حفظ قائمة التحقق.", "Couldn't save the checklist."), "error");
      }
    });
  };
  return (
    <div>
      <p className="mb-2 flex items-center justify-between text-xs text-ink-500">
        <span>{label}</span>
        <span className="num" aria-live="polite">
          {done.filter((k) => items.some((i) => i.key === k)).length}/{items.length}
          {pending && <span className="ms-2">{t("جارٍ الحفظ…", "Saving…")}</span>}
        </span>
      </p>
      <ul className="space-y-1">
        {items.map((i) => {
          const on = done.includes(i.key);
          return (
            <li key={i.key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={disabled}
                onClick={() => toggle(i.key)}
                className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-start text-sm hover:bg-ink-900/[0.04] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span aria-hidden className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border", on ? "border-brand-700 bg-brand-700 text-white" : "border-line-strong bg-surface")}>
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className={cn(on ? "text-ink-600 line-through decoration-ink-400/60" : "text-ink-900")}>{t(...i.label)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
