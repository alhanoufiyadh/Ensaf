"use client";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { cn } from "@/lib/cn";
import { withParams, type SP } from "@/lib/url";

export function Pagination({ page, pageSize, total, path, sp }: { page: number; pageSize: number; total: number; path: string; sp: SP }) {
  const t = useTranslator();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn = "inline-flex size-8 items-center justify-center rounded-md border border-line text-ink-700 hover:bg-subtle";
  const nums: number[] = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <p className="text-ink-500">
        {t("عرض", "Showing")} <span className="num font-medium text-ink-800">{from}–{to}</span> {t("من", "of")} <span className="num font-medium text-ink-800">{total}</span>
      </p>
      <nav className="flex items-center gap-1" aria-label={t("ترقيم الصفحات", "Pagination")}>
        {page > 1 ? (
          <Link className={btn} href={withParams(path, sp, { page: String(page - 1) })} aria-label={t("الصفحة السابقة", "Previous page")} scroll={false}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          </Link>
        ) : (
          <span className={cn(btn, "opacity-40")} aria-hidden><ChevronRight className="size-4 ltr:rotate-180" aria-hidden /></span>
        )}
        {nums.map((n) => (
          <Link key={n} href={withParams(path, sp, { page: String(n) })} scroll={false} aria-current={n === page ? "page" : undefined}
            className={cn("num inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm", n === page ? "bg-brand-700 font-semibold text-white" : "text-ink-700 hover:bg-subtle")}>
            {n}
          </Link>
        ))}
        {page < pages ? (
          <Link className={btn} href={withParams(path, sp, { page: String(page + 1) })} aria-label={t("الصفحة التالية", "Next page")} scroll={false}>
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Link>
        ) : (
          <span className={cn(btn, "opacity-40")} aria-hidden><ChevronLeft className="size-4 ltr:rotate-180" aria-hidden /></span>
        )}
      </nav>
    </div>
  );
}
