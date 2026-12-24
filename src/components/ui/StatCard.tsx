import Link from "next/link";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/** KPI tile: one headline number, a label, and an optional context line. */
export function StatCard({ label, value, hint, icon, href, emphasis }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; href?: string; emphasis?: "danger" | "brand" }) {
  const body = (
    <div className="flex h-full items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-500">{label}</p>
        <p className={cn("num mt-1.5 text-[26px] font-bold leading-none tracking-tight", emphasis === "danger" ? "text-danger-600" : "text-ink-900")}>{value}</p>
        {hint && <p className="mt-2 text-xs text-ink-500">{hint}</p>}
      </div>
      {icon && <div className={cn("grid size-9 shrink-0 place-items-center rounded-md", emphasis === "danger" ? "bg-danger-50 text-danger-600" : "bg-brand-50 text-brand-700")}>{icon}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="card block transition-colors hover:border-brand-300">
      {body}
    </Link>
  ) : (
    <div className="card">{body}</div>
  );
}
