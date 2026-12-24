// Thresholds for the Early Warning Center (and the training committee quorum, which uses the same admin form). Defaults are training assumptions, editable by an
// administrator. They are rules over real records; nothing here predicts the future.
export const THRESHOLD_FIELDS = [
  { key: "soonDays", ar: "نافذة الاقتراب من المهلة (أيام)", en: "Due-soon window (days)", def: 2, min: 1, max: 14 },
  { key: "spikeMin", ar: "أقل عدد شكاوى لمقدم خدمة خلال 30 يوماً لاعتباره مرتفعاً", en: "Minimum complaints in 30 days to flag a provider's volume", def: 4, min: 2, max: 100 },
  { key: "spikeFactor", ar: "معامل الارتفاع مقارنة بالـ 30 يوماً السابقة", en: "Increase factor versus the previous 30 days", def: 1.5, min: 1.1, max: 10 },
  { key: "recurringMin", ar: "أقل عدد شكاوى متشابهة (نفس المزود والتصنيف) خلال 30 يوماً", en: "Minimum similar complaints (same provider and category) in 30 days", def: 3, min: 2, max: 50 },
  { key: "workloadSpread", ar: "فرق الحالات النشطة بين الباحثين لاعتبار التوزيع غير متوازن", en: "Active-case gap between researchers to flag uneven workload", def: 3, min: 2, max: 50 },
  { key: "decisionIdleDays", ar: "أيام بقاء قرار صادر دون إحالة للتنفيذ", en: "Days a decision may wait before being sent for implementation", def: 3, min: 1, max: 30 },
  { key: "poorMinCases", ar: "أقل عدد طلبات إفادة لتقييم أداء مقدم الخدمة", en: "Minimum response requests to assess a provider's performance", def: 4, min: 2, max: 100 },
  { key: "poorLateRate", ar: "نسبة التأخر في الرد التي تُعد ضعيفة (%)", en: "Late-response rate considered poor (%)", def: 40, min: 5, max: 100 },
  { key: "committeeQuorum", ar: "نصاب اللجنة التدريبي: أقل عدد أصوات من أعضاء غير متنحّين قبل إصدار القرار", en: "Training committee quorum: minimum votes from non-recused members before a decision", def: 3, min: 1, max: 9 },
] as const;
export type ThresholdKey = (typeof THRESHOLD_FIELDS)[number]["key"];
export type Thresholds = Record<ThresholdKey, number>;
export const DEFAULT_THRESHOLDS = Object.fromEntries(THRESHOLD_FIELDS.map((f) => [f.key, f.def])) as Thresholds;
export const THRESHOLD_SETTING_KEY = "earlyWarning.thresholds";

/** Parses stored JSON; any missing or out-of-range value falls back to its default. */
export function parseThresholds(json: string | null | undefined): Thresholds {
  let raw: Record<string, unknown> = {};
  try { raw = json ? JSON.parse(json) : {}; } catch { raw = {}; }
  const out = { ...DEFAULT_THRESHOLDS };
  for (const f of THRESHOLD_FIELDS) {
    const v = Number(raw[f.key]);
    if (Number.isFinite(v) && v >= f.min && v <= f.max) out[f.key] = v;
  }
  return out;
}
