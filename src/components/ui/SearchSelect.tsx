"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFormState } from "./Form";

export type Option = { value: string; label: string; description?: string; badge?: string };

/** Accessible searchable select (combobox + listbox). Submits through a hidden input. */
export function SearchSelect({
  name,
  label,
  options,
  required,
  placeholder,
  hint,
  defaultValue,
  onChange,
  className,
}: {
  name: string;
  label: string;
  options: Option[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  className?: string;
}) {
  const state = useFormState();
  const error = state.fieldErrors?.[name];
  const [value, setValue] = useState(state.values?.[name] ?? defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const t = useTranslator();
  placeholder ??= t("اختر…", "Select…");
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (defaultValue !== undefined) setValue(defaultValue);
  }, [defaultValue]);
  const filtered = useMemo(() => {
    const s = q.trim();
    return s ? options.filter((o) => o.label.includes(s) || o.description?.includes(s)) : options;
  }, [q, options]);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => {
    if (open) {
      setQ("");
      setActive(Math.max(0, options.findIndex((o) => o.value === value)));
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o: Option) => {
    setValue(o.value);
    onChange?.(o.value);
    setOpen(false);
  };

  return (
    <div className={cn("relative min-w-0", className)} ref={box}>
      <label id={`${id}-label`} className="mb-1.5 block text-sm font-medium text-ink-800">
        {label}
        {required && <span className="ms-0.5 text-danger-600" aria-hidden>*</span>}
      </label>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label`}
        aria-invalid={!!error}
        aria-required={required || undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 text-start text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600/25",
          error ? "border-danger-600" : "border-line-strong hover:border-ink-300 focus:border-brand-600",
        )}
      >
        <span className={cn("truncate", !selected && "text-ink-400")}>{selected?.label ?? placeholder}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-500" aria-hidden />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-md border border-line bg-surface shadow-pop">
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="size-4 text-ink-400" aria-hidden />
            <input
              ref={input}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, filtered.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered[active]) pick(filtered[active]);
                } else if (e.key === "Escape") setOpen(false);
              }}
              role="combobox"
              aria-controls={`${id}-list`}
              aria-expanded
              aria-activedescendant={filtered[active] ? `${id}-o-${active}` : undefined}
              placeholder={t("ابحث…", "Search…")}
              className="h-10 w-full bg-transparent text-sm focus:outline-none"
            />
          </div>
          <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 && <li className="px-3 py-3 text-sm text-ink-500">{t("لا توجد نتائج مطابقة", "No matching results")}</li>}
            {filtered.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-o-${i}`}
                role="option"
                aria-selected={o.value === value}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o);
                }}
                className={cn("flex cursor-pointer items-start gap-2 px-3 py-2 text-sm", i === active && "bg-brand-50")}
              >
                <Check className={cn("mt-0.5 size-4 shrink-0 text-brand-700", o.value !== value && "invisible")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-ink-900">{o.label}</span>
                    {o.badge && <span className="rounded bg-brand-700 px-1.5 py-px text-2xs font-medium text-white">{o.badge}</span>}
                  </span>
                  {o.description && <span className="mt-0.5 block text-xs text-ink-500">{o.description}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {hint && !error && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>}
      {error && <p id={`${id}-err`} className="mt-1.5 text-xs font-medium text-danger-600">{error}</p>}
    </div>
  );
}
