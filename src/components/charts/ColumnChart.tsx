import { getTranslator } from "@/lib/preferences-server";
import Link from "next/link";
import { fmtNumber } from "@/lib/format";

/**
 * Single-series vertical columns (e.g. complaints per month).
 * Recessive grid, rounded data-ends anchored to the baseline, hover tooltip per column,
 * and a visually-hidden table for screen readers.
 */
export async function ColumnChart({ data, unit: unitProp, height = 180, caption }: { data: { label: string; value: number; href?: string }[]; unit?: string; height?: number; caption: string }) {
  const t = await getTranslator();
  const unit = unitProp ?? t("شكوى", "complaints");
  const max = Math.max(...data.map((d) => d.value), 1);
  const nice = Math.ceil(max / 5) * 5 || 5;
  const ticks = [0, nice / 2, nice];
  return (
    <figure>
      <div className="relative flex gap-3" style={{ height }}>
        <div className="num flex flex-col-reverse justify-between pb-6 text-2xs text-ink-400" aria-hidden>
          {ticks.map((t) => (
            <span key={t}>{fmtNumber(t)}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between" aria-hidden>
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-line" />
            ))}
          </div>
          <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[2px]">
            {data.map((d) => {
              const inner = (
                <>
                  <div className="w-full max-w-9 rounded-t-[4px] bg-brand-600 transition-[filter] group-hover:brightness-110" style={{ height: `${(d.value / nice) * 100}%`, minHeight: d.value ? 3 : 0 }} />
                  <span role="tooltip" className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-ink-900 px-2 py-1 text-xs text-white shadow-pop group-hover:block group-focus-visible:block">
                    {d.label}: <span className="num">{fmtNumber(d.value)}</span> {unit}
                  </span>
                </>
              );
              const cls = "group relative flex h-full flex-1 items-end justify-center";
              return d.href && d.value > 0 ? (
                <Link key={d.label} href={d.href} className={`${cls} cursor-pointer rounded-sm focus-visible:outline-2`} aria-label={`${d.label}: ${fmtNumber(d.value)} ${unit}`}>{inner}</Link>
              ) : (
                <div key={d.label} className={cls}>{inner}</div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex gap-[2px]" aria-hidden>
            {data.map((d) => (
              <span key={d.label} className="flex-1 truncate text-center text-2xs text-ink-500">
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th>{d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
