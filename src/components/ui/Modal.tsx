"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { buttonClass, type ButtonVariant, type ButtonSize } from "./Button";
import { cn } from "@/lib/cn";

/** Modal dialog built on <dialog>: focus trap, Esc to close, backdrop. */
export function Modal({
  triggerLabel,
  triggerIcon,
  triggerVariant = "secondary",
  triggerSize = "md",
  triggerClassName,
  title,
  description,
  children,
  size = "md",
}: {
  triggerLabel: ReactNode;
  triggerIcon?: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerClassName?: string;
  title: string;
  description?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const t = useTranslator();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className={buttonClass(triggerVariant, triggerSize, triggerClassName)} onClick={() => setOpen(true)}>
        {triggerIcon}
        {triggerLabel}
      </button>
      <dialog
        ref={ref}
        onClose={close}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        aria-labelledby="modal-title"
        className={cn("m-auto w-[calc(100%-2rem)] rounded-lg border border-line bg-surface p-0 text-ink-900 shadow-pop", size === "lg" ? "max-w-2xl" : "max-w-lg")}
      >
        {open && (
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <h2 id="modal-title" className="text-base font-semibold">
                  {title}
                </h2>
                {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
              </div>
              <button type="button" onClick={close} aria-label={t("إغلاق النافذة", "Close dialog")} className="rounded p-1 text-ink-400 hover:bg-ink-900/5 hover:text-ink-700">
                <X className="size-5" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{typeof children === "function" ? children(close) : children}</div>
          </div>
        )}
      </dialog>
    </>
  );
}
