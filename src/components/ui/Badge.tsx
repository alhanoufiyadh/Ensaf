"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { labels } from "@/lib/i18n/labels";
import { cn } from "@/lib/cn";
import { STATUS_META, type Status, type Tone } from "@/server/workflow/transitions";
import type { ReactNode } from "react";

const tones: Record<Tone, string> = {
  neutral: "bg-ink-900/[0.06] text-ink-700 ring-ink-900/10",
  info: "bg-info-50 text-info-700 ring-info-600/20",
  warning: "bg-warning-50 text-warning-700 ring-warning-600/25",
  progress: "bg-progress-50 text-progress-600 ring-progress-600/20",
  success: "bg-brand-50 text-brand-800 ring-brand-600/20",
  danger: "bg-danger-50 text-danger-700 ring-danger-600/20",
  brand: "bg-sand-50 text-sand-700 ring-sand-400/40",
};
const dots: Record<Tone, string> = {
  neutral: "bg-ink-400",
  info: "bg-info-600",
  warning: "bg-warning-600",
  progress: "bg-progress-600",
  success: "bg-brand-600",
  danger: "bg-danger-600",
  brand: "bg-sand-600",
};

export function Badge({ tone = "neutral", children, dot = true, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone], className)}>
      {dot && <span aria-hidden className={cn("size-1.5 rounded-full", dots[tone])} />}
      {children}
    </span>
  );
}

/** Status badge. `publicView` shows the grouped label a beneficiary sees. */
export function StatusBadge({ status, publicView = false }: { status: string; publicView?: boolean }) {
  const L = labels(useLocale());
  const m = STATUS_META[status as Status];
  if (!m) return <Badge>{status}</Badge>;
  return <Badge tone={m.tone}>{publicView ? L.publicStatus(status) : L.status(status)}</Badge>;
}

export function OverdueBadge({ children }: { children?: ReactNode }) {
  const t = useTranslator();
  return <Badge tone="danger">{children ?? t("متأخر", "Overdue")}</Badge>;
}

/** Marks complaints filed by accounts created through public registration (not seed data). */
export function VisitorBadge({ label }: { label: string }) {
  return <Badge tone="neutral" dot={false} className="me-1 align-middle text-2xs">{label}</Badge>;
}
