import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

import { sp1, withParams, type SP } from "@/lib/url";
export { sp1, withParams, type SP };
// Pagination needs the language on the client; it lives in its own client module so that this file
// (and sp1/withParams above) stays usable from server components.
export { Pagination } from "./Pagination";

export function Table({ children, className, tableClassName = "min-w-[720px]" }: { children: ReactNode; className?: string; tableClassName?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className={cn("w-full border-collapse text-sm", tableClassName)}>{children}</table>
    </div>
  );
}
export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-subtle">
      <tr className="border-b border-line">{children}</tr>
    </thead>
  );
}
export function Th({ children, className, sortKey, path, sp }: { children?: ReactNode; className?: string; sortKey?: string; path?: string; sp?: SP }) {
  const base = "relative px-4 py-2.5 text-start text-xs font-semibold text-ink-600 whitespace-nowrap";
  if (!sortKey || !path || !sp) return <th scope="col" className={cn(base, className)}>{children}</th>;
  const cur = sp1(sp, "sort");
  const dir = sp1(sp, "dir") === "asc" ? "asc" : "desc";
  const on = cur === sortKey;
  const next = on && dir === "desc" ? "asc" : "desc";
  const Icon = on ? (dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th scope="col" className={cn(base, className)} aria-sort={on ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <Link href={withParams(path, sp, { sort: sortKey, dir: next, page: undefined })} scroll={false} className={cn("inline-flex items-center gap-1 hover:text-ink-900", on && "text-ink-900")}>
        {children}
        <Icon className={cn("size-3.5", !on && "text-ink-300")} aria-hidden />
      </Link>
    </th>
  );
}
export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn("border-b border-line last:border-0 transition-colors hover:bg-brand-50/35", className)}>{children}</tr>;
}
export function Td({ children, className, colSpan, suppressHydrationWarning }: { children?: ReactNode; className?: string; colSpan?: number; suppressHydrationWarning?: boolean }) {
  return <td colSpan={colSpan} suppressHydrationWarning={suppressHydrationWarning} className={cn("px-4 py-3 align-middle text-ink-800", className)}>{children}</td>;
}
