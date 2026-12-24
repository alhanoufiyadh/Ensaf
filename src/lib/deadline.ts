import { DAY_MS, calendarDaysUntil, fmtDays } from "./format";
import type { Locale } from "./preferences";

export const REMINDER_LEAD_MS = 2 * DAY_MS;

export function deadlineStatus(dueDate: Date, now = new Date(), locale: Locale = "ar") {
  const ms = dueDate.getTime() - now.getTime();
  const overdue = ms < 0;
  const hours = Math.max(1, Math.ceil(Math.abs(ms) / 3600000));
  const en = locale === "en";
  const duration = hours < 24 && Math.abs(calendarDaysUntil(dueDate, now)) < 1 ? (en ? `${hours} ${hours === 1 ? "hour" : "hours"}` : `${hours} ساعة`) : fmtDays(Math.max(1, Math.abs(calendarDaysUntil(dueDate, now))), locale);
  return {
    tone: overdue ? "danger" as const : ms <= REMINDER_LEAD_MS ? "warning" as const : "info" as const,
    text: en
      ? overdue ? `Overdue by ${duration}` : ms <= REMINDER_LEAD_MS ? `Due soon · ${duration} left` : `${duration} left`
      : overdue ? `تجاوز المهلة بـ ${duration}` : ms <= REMINDER_LEAD_MS ? `تقترب المهلة · المتبقي ${duration}` : `المتبقي ${duration}`,
  };
}
