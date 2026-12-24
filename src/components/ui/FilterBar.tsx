"use client";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { controlClass } from "./Form";
import { buttonClass } from "./Button";
import { cn } from "@/lib/cn";
import { sp1, type SP } from "./Table";

export type FilterDef =
  | { type: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | { type: "date"; name: string; label: string };

/** GET form: search + filters. Works without JavaScript; state lives in the URL. */
export function FilterBar({ path, sp, filters = [], searchPlaceholder, keep = [] }: { path: string; sp: SP; filters?: FilterDef[]; searchPlaceholder?: string; keep?: string[] }) {
  const t = useTranslator();
  searchPlaceholder ??= t("بحث…", "Search…");
  const active = ["q", ...filters.map((f) => f.name)].some((k) => sp1(sp, k));
  return (
    <form action={path} method="get" className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3" role="search">
      {keep.map((k) => sp1(sp, k) && <input key={k} type="hidden" name={k} value={sp1(sp, k)} />)}
      {sp1(sp, "sort") && <input type="hidden" name="sort" value={sp1(sp, "sort")} />}
      {sp1(sp, "dir") && <input type="hidden" name="dir" value={sp1(sp, "dir")} />}
      <div className="relative min-w-[220px] flex-1">
        <label htmlFor="flt-q" className="sr-only">{t("بحث", "Search")}</label>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
        <input id="flt-q" name="q" defaultValue={sp1(sp, "q")} placeholder={searchPlaceholder} className={cn(controlClass, "h-9 ps-9")} />
      </div>
      {filters.map((f) => (
        <div key={f.name} className="min-w-[140px]">
          <label htmlFor={`flt-${f.name}`} className="mb-1 block text-2xs font-medium text-ink-500">{f.label}</label>
          {f.type === "select" ? (
            <select id={`flt-${f.name}`} name={f.name} defaultValue={sp1(sp, f.name) ?? ""} className={cn(controlClass, "h-9 pe-2")}>
              <option value="">{t("الكل", "All")}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          ) : (
            <input id={`flt-${f.name}`} type="date" name={f.name} defaultValue={sp1(sp, f.name)} className={cn(controlClass, "h-9 min-h-0")} />
          )}
        </div>
      ))}
      <div className="flex gap-2">
        <button className={buttonClass("secondary", "sm", "h-9")} type="submit">
          <SlidersHorizontal className="size-4" aria-hidden /> {t("تطبيق", "Apply")}
        </button>
        {active && (
          <Link href={path + (keep.length ? "?" + keep.filter((k) => sp1(sp, k)).map((k) => `${k}=${sp1(sp, k)}`).join("&") : "")} className={buttonClass("ghost", "sm", "h-9")}>
            <X className="size-4" aria-hidden /> {t("مسح", "Clear")}
          </Link>
        )}
      </div>
    </form>
  );
}
