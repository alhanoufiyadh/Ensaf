// A recurring-issue alert is only a DETECTED PATTERN (a rule over recent records). It becomes a CONFIRMED SYSTEMIC PROBLEM
// only when an administrator reviews the affected complaints and says so, with a reason. Stored as a small JSON setting.
export const SYSTEMIC_KEY = "alerts.confirmedSystemic";
export const PATTERN_ALERT = /^(spike|recurring|poor)-[0-9:]+$/;
export type Confirmed = Record<string, { by: string; at: string; note: string }>;
export function parseConfirmed(json: string | null | undefined): Confirmed {
  try { const v = json ? JSON.parse(json) : {}; return v && typeof v === "object" && !Array.isArray(v) ? (v as Confirmed) : {}; } catch { return {}; }
}
