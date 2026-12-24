import { cn } from "@/lib/cn";
import { AlertTriangle, Inbox, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ title, description, action, icon, compact }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-8" : "px-6 py-14")}>
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-canvas text-ink-400 ring-1 ring-line">{icon ?? <Inbox className="size-5" strokeWidth={1.6} />}</div>
      <p className="text-sm font-semibold text-ink-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const alertStyles = {
  info: { box: "bg-info-50 border-info-600/20 text-info-700", Icon: Info },
  success: { box: "bg-brand-50 border-brand-600/20 text-brand-800", Icon: CheckCircle2 },
  warning: { box: "bg-warning-50 border-warning-600/25 text-warning-700", Icon: AlertTriangle },
  danger: { box: "bg-danger-50 border-danger-600/20 text-danger-700", Icon: XCircle },
};

export function Alert({ tone = "info", title, children, className, tabIndex }: { tone?: keyof typeof alertStyles; title?: string; children?: ReactNode; className?: string; tabIndex?: number }) {
  const { box, Icon } = alertStyles[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} tabIndex={tabIndex} className={cn("flex gap-3 rounded-md border px-4 py-3 text-sm", box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "leading-relaxed")}>{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-ink-900/[0.06]", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-e-transparent", className)} />;
}

/** Loading placeholder. `label` is the accessible name in the current language (e.g. t("جارٍ التحميل", "Loading")). */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
