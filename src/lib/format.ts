// Locale-aware formatting. Every screen formats dates, times, numbers and durations
// through these helpers, so a page never mixes "17 Dec" with "17 ديسمبر 2026".
// Gregorian calendar and Latin digits in both languages; times are shown in Riyadh time.
import type { Locale } from "./preferences";

const TZ = "Asia/Riyadh";
const DATE_LOCALE: Record<Locale, string> = { ar: "ar-SA-u-ca-gregory-nu-latn", en: "en-GB-u-ca-gregory" };
const TIME_LOCALE: Record<Locale, string> = { ar: "ar-SA-u-ca-gregory-nu-latn", en: "en-US" };
type D = Date | string | null | undefined;

/** 17 December 2026 · 17 ديسمبر 2026 */
export function fmtDate(d: D, locale: Locale = "ar"): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(DATE_LOCALE[locale], { timeZone: TZ, year: "numeric", month: "long", day: "numeric" }).format(new Date(d));
}
/** 17 Dec 2026 · 17 ديسمبر 2026 (narrow table columns; Arabic has no short month names) */
export function fmtDateCompact(d: D, locale: Locale = "ar"): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(DATE_LOCALE[locale], { timeZone: TZ, year: "numeric", month: locale === "en" ? "short" : "long", day: "numeric" }).format(new Date(d));
}
/** 17/12/2026 (tables and exports) */
export function fmtDateShort(d: D, locale: Locale = "ar"): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(DATE_LOCALE[locale], { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
}
/** 9:08 AM · 09:08 ص */
export function fmtTime(d: D, locale: Locale = "ar"): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(TIME_LOCALE[locale], { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(d));
}
/** 17 December 2026, 9:08 AM — the same date style as fmtDate, plus the time. */
export function fmtDateTime(d: D, locale: Locale = "ar"): string {
  if (!d) return "—";
  return `${fmtDate(d, locale)}${locale === "en" ? "," : "،"} ${fmtTime(d, locale)}`;
}
export function fmtNumber(n: number, digits = 0): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}
export function fmtBytes(n: number, locale: Locale = "ar"): string {
  const [b, kb, mb] = locale === "en" ? ["bytes", "KB", "MB"] : ["بايت", "ك.ب", "م.ب"];
  if (n < 1024) return `${n} ${b}`;
  if (n < 1024 * 1024) return `${fmtNumber(n / 1024, 0)} ${kb}`;
  return `${fmtNumber(n / 1024 / 1024, 1)} ${mb}`;
}
export const DAY_MS = 86_400_000;
export function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / DAY_MS);
}
export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}

/** "13 hours ago" · "قبل 13 ساعة" (Intl.RelativeTimeFormat) */
export function fmtRelative(d: Date | string, now = new Date(), locale: Locale = "ar"): string {
  const rtf = new Intl.RelativeTimeFormat(locale === "en" ? "en" : "ar-u-nu-latn", { numeric: "auto" });
  const sec = Math.round((new Date(d).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(sec);
  if (abs < 60) return rtf.format(0, "second");
  if (abs < 3600) return rtf.format(Math.round(sec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), "hour");
  if (abs < 30 * 86400) return rtf.format(Math.round(sec / 86400), "day");
  return fmtDate(d, locale);
}

/** Arabic counted noun for days: 1 يوم واحد، 2 يومان، 3–10 أيام، 11+ يوماً. */
export function arDays(n: number): string {
  n = Math.abs(Math.round(n));
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومان";
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوماً`;
}
/** A number of days in the requested language. */
export function fmtDays(n: number, locale: Locale = "ar"): string {
  if (locale === "ar") return arDays(n);
  n = Math.abs(Math.round(n));
  return `${n} ${n === 1 ? "day" : "days"}`;
}
/** The Riyadh calendar day (days since 1970) of a moment: the one place every "days overdue / days left" figure is measured from. */
export function riyadhDay(d: Date | string): number {
  const [y, m, dd] = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d)).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, dd) / DAY_MS);
}
/** Calendar days from `now` to `due` in Riyadh time: negative when the due day has passed. Shared by every deadline label so no two screens can disagree. */
export const calendarDaysUntil = (due: Date | string, now: Date = new Date()): number => riyadhDay(due) - riyadhDay(now);

export function dueText(due: Date | string, now = new Date(), locale: Locale = "ar"): { text: string; overdue: boolean } {
  const d = calendarDaysUntil(due, now);
  const hoursLate = Math.max(1, Math.ceil((now.getTime() - new Date(due).getTime()) / 3600000));
  // Due earlier today and already past: overdue, counted in hours (the same wording the deadline badge uses).
  if (d === 0 && new Date(due).getTime() < now.getTime()) return locale === "en" ? { text: `Overdue by ${hoursLate} ${hoursLate === 1 ? "hour" : "hours"}`, overdue: true } : { text: `متأخر — ${hoursLate} ساعة`, overdue: true };
  if (locale === "en") {
    if (d < 0) return { text: `Overdue by ${fmtDays(d, "en")}`, overdue: true };
    if (d === 0) return { text: "Due today", overdue: false };
    return { text: `${fmtDays(d, "en")} left`, overdue: false };
  }
  if (d < 0) return { text: `متأخر — ${arDays(d)}`, overdue: true };
  if (d === 0) return { text: "يستحق اليوم", overdue: false };
  return { text: `متبقٍ ${arDays(d)}`, overdue: false };
}

/** A date that has not arrived yet is a due date; one that has passed is "since". Used for the label in front of the date on attention lists. */
export const sinceKind = (d: Date | string, now = new Date()): "due" | "since" => (new Date(d).getTime() > now.getTime() ? "due" : "since");
