// Reporting periods shared by the dashboard, reports, complaint lists and exports, so every
// drill-down applies exactly the same cut-off as the metric it came from.
export type Period = { from?: Date; to?: Date };

export const PERIODS = [
  { key: "30", label: "30 يوماً", labelEn: "30 days" },
  { key: "90", label: "90 يوماً", labelEn: "90 days" },
  { key: "365", label: "سنة", labelEn: "1 year" },
  { key: "all", label: "الكل", labelEn: "All" },
];

export const isPeriod = (k: string | undefined): k is string => !!k && PERIODS.some((p) => p.key === k);

export function periodFrom(key: string): Period {
  if (key === "all" || !isPeriod(key)) return {};
  return { from: new Date(Date.now() - Number(key) * 86400000) };
}

/** A calendar month "YYYY-MM" in server time, as the monthly chart counts it. */
export function monthRange(month: string | undefined): { start: Date; end: Date } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  if (mo < 0 || mo > 11) return null;
  return { start: new Date(y, mo, 1), end: new Date(y, mo + 1, 1) };
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (v: string | null | undefined) => (v && ISO_DAY.test(v) && !Number.isNaN(new Date(v).getTime()) ? v : undefined);

/**
 * The reporting range from URL parameters: a custom from/to (YYYY-MM-DD, both inclusive) wins over a
 * preset period. Every report view and export reads the range through this one function, so the page,
 * Excel, PDF and CSV always cover the same complaints.
 */
export function reportRange(get: (key: string) => string | null | undefined) {
  let from = validDay(get("from"));
  let to = validDay(get("to"));
  if (from && to && from > to) [from, to] = [to, from];
  if (from || to) {
    return { custom: true as const, period: "all", from, to, range: { from: from ? new Date(from) : undefined, to: to ? new Date(to) : undefined } as Period, params: { from, to } as Record<string, string | undefined> };
  }
  const key = get("period");
  const period = isPeriod(key ?? undefined) ? key! : "all";
  return { custom: false as const, period, from: undefined, to: undefined, range: periodFrom(period), params: { period: period === "all" ? undefined : period } as Record<string, string | undefined> };
}

export const rangeQuery = (params: Record<string, string | undefined>) => new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
