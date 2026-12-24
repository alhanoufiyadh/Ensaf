"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const t = useTranslator();
  return (
    <nav aria-label={t("مسار التنقل", "Breadcrumb")} className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-500">
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {c.href ? (
              <Link href={c.href} className="hover:text-brand-700 hover:underline underline-offset-4">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink-700">
                {c.label}
              </span>
            )}
            {i < items.length - 1 && <ChevronLeft className="size-3 text-ink-300" aria-hidden />}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, description, crumbs, actions, meta }: { title: ReactNode; description?: ReactNode; crumbs?: Crumb[]; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <header className="mb-6">
      {crumbs && <Breadcrumbs items={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 dir="auto" className="text-[22px] font-bold leading-tight text-ink-900 sm:text-2xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-500">{description}</p>}
          {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
