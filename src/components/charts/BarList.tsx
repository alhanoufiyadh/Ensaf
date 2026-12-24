import { getTranslator } from "@/lib/preferences-server";
import Link from "next/link";
import { fmtNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export type BarDatum = { label: string; value: number; href?: string; note?: string; active?: boolean };

/**
 * Horizontal single-series bar list. Labels and values are text (readable,
 * doubles as the table view); bars use one brand hue; hover shows a tooltip.
 */
export async function BarList({ data, unit: unitProp, max, emptyText: emptyProp, tone = "brand" }: { data: BarDatum[]; unit?: string; max?: number; emptyText?: string; tone?: "brand" | "danger" }) {
  const t = await getTranslator();
  const unit = unitProp ?? t("شكوى", "complaints");
  const emptyText = emptyProp ?? t("لا توجد بيانات للفترة المحددة", "No data for the selected period");
  if (!data.length || data.every((d) => d.value === 0)) return <p className="py-6 text-center text-sm text-ink-500">{emptyText}</p>;
  const m = max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-2.5">
      {data.map((d) => {
        const pct = (d.value / m) * 100;
        const row = (
          <div className="group relative">
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className={cn("truncate", d.active ? "font-semibold text-brand-800" : "text-ink-800")}>{d.label}</span>
              <span className="num shrink-0 font-semibold text-ink-900">{fmtNumber(d.value)}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-ink-900/[0.05]">
              <div className={cn("h-2 rounded-full transition-[filter] group-hover:brightness-110", tone === "danger" ? "bg-danger-600" : "bg-brand-600")} style={{ width: `${Math.max(pct, d.value > 0 ? 2 : 0)}%` }} />
            </div>
            <span role="tooltip" className="pointer-events-none absolute -top-8 start-0 z-10 hidden whitespace-nowrap rounded-md bg-ink-900 px-2 py-1 text-xs text-white shadow-pop group-hover:block">
              {d.label}: <span className="num">{fmtNumber(d.value)}</span> {unit}
              {d.note ? ` — ${d.note}` : ""}
            </span>
          </div>
        );
        return <li key={d.label}>{d.href ? <Link href={d.href} aria-current={d.active ? "true" : undefined} className={cn("-mx-2 block cursor-pointer rounded px-2 py-1 hover:bg-ink-900/[0.04] focus-visible:outline-2", d.active && "bg-brand-50")}>{row}</Link> : row}</li>;
      })}
    </ul>
  );
}
