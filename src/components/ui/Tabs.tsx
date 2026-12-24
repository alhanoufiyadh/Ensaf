"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import Link from "next/link";
import { cn } from "@/lib/cn";

/** URL-driven tabs (?tab=...) so each tab is linkable and works without JS. */
export function Tabs({ tabs, active, base }: { tabs: { key: string; label: string; count?: number }[]; active: string; base: string }) {
  const t = useTranslator();
  return (
    <div className="-mx-1 mb-5 overflow-x-auto border-b border-line">
      <nav className="flex min-w-max gap-1 px-1" aria-label={t("تبويبات", "Tabs")}>
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <Link
              key={t.key}
              href={`${base}${base.includes("?") ? "&" : "?"}tab=${t.key}`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={cn(
                "relative -mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                on ? "border-brand-700 text-brand-800" : "border-transparent text-ink-500 hover:border-line-strong hover:text-ink-800",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={cn("num rounded-full px-1.5 py-px text-2xs", on ? "bg-brand-700 text-white" : "bg-ink-900/[0.06] text-ink-600")}>{t.count}</span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
