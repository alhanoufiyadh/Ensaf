"use client";
import { useTranslator } from "@/components/layout/Preferences";
import { cn } from "@/lib/cn";

/** Two opposing forms share the same center, leaving an open path through the mark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("ensaf-mark size-9 shrink-0", className)} aria-hidden>
      <path fill="currentColor" d="M6 21v-8l14-9 14 9v4h-4v-2L20 8.5 10 15v6H6Zm28-1v7l-14 9-14-9v-3h4v1l10 6.5L30 25v-5h4Z" />
      <path className="ensaf-mark-center" d="m20 15 5 5-5 5-5-5 5-5Z" />
    </svg>
  );
}

export function Logo({ inverted, subtitle = true, className }: { inverted?: boolean; subtitle?: boolean; className?: string }) {
  const translate = useTranslator();
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={inverted ? "ensaf-mark-inverted" : undefined} />
      <span className="leading-tight">
        <span className={cn("block text-lg font-bold", inverted ? "text-white" : "text-ink-900")}>{translate("إنصاف", "Ensaf")}</span>
        {/* The tagline is hidden on phones, where it wrapped onto three lines beside the header actions. */}
        {subtitle && <span className={cn("hidden whitespace-nowrap text-2xs sm:block", inverted ? "text-brand-100" : "text-ink-500")}>{translate("منصة إدارة الشكاوى", "Complaints Management Platform")}</span>}
      </span>
    </span>
  );
}
