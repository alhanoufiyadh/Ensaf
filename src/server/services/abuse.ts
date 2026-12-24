import "server-only";
// Abuse protection for the public demo: a per-IP sliding-window rate limit and a honeypot
// check. Limits live in this server process (one Node process serves the app); a restart
// clears them, which is acceptable for a demo and is documented in the limitations.
import { bi } from "@/lib/i18n/messages";
import { clientIp } from "@/server/auth/session";
import { DomainError } from "@/server/workflow/engine";

type Rule = { limit: number; windowMs: number };
export const RATE_RULES = {
  login: { limit: 10, windowMs: 10 * 60_000 },
  otp: { limit: 5, windowMs: 10 * 60_000 },
  register: { limit: 5, windowMs: 60 * 60_000 },
  complaint: { limit: 10, windowMs: 60 * 60_000 },
  upload: { limit: 30, windowMs: 60 * 60_000 },
  translateDemo: { limit: 6, windowMs: 10 * 60_000 },
  localizeUi: { limit: 8, windowMs: 10 * 60_000 },
  translateForm: { limit: 15, windowMs: 60 * 60_000 },
  judge: { limit: 6, windowMs: 10 * 60_000 },
  // role switching by a holder of a valid judges pass (single-use signed tickets, nothing to guess): generous so a committee on one network is not blocked
  judgeSwitch: { limit: 120, windowMs: 10 * 60_000 },
} satisfies Record<string, Rule>;
export type RateKey = keyof typeof RATE_RULES;

const hits = new Map<string, number[]>();

/** Records one attempt; returns the seconds to wait when the limit is exceeded, else 0. */
export function hit(key: string, rule: Rule, now = Date.now()): number {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < rule.windowMs);
  if (recent.length >= rule.limit) {
    hits.set(key, recent);
    return Math.ceil((recent[0] + rule.windowMs - now) / 1000);
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60 * 60_000)) hits.delete(k);
  return 0;
}

export class RateLimitError extends DomainError {}

/** Throws a bilingual error when this IP has made too many attempts of this kind. */
export async function rateLimit(kind: RateKey) {
  if (process.env.RATE_LIMIT_DISABLED === "true") return;
  const ip = (await clientIp()) ?? "unknown";
  const wait = hit(`${kind}:${ip}`, RATE_RULES[kind]);
  if (wait > 0) {
    const mins = Math.max(1, Math.ceil(wait / 60));
    throw new RateLimitError(bi(`محاولات كثيرة من جهازك. حاول مرة أخرى بعد ${mins} دقيقة.`, `Too many attempts from your device. Please try again in ${mins} ${mins === 1 ? "minute" : "minutes"}.`));
  }
}

/** Hidden field that people never fill in; automated form fillers usually do. */
export const HONEYPOT_FIELD = "website";
export function isBot(fd: FormData) {
  const v = fd.get(HONEYPOT_FIELD);
  return typeof v === "string" && v.trim() !== "";
}
export const BOT_ERROR = bi("تعذّر إرسال النموذج. حدّث الصفحة وحاول مرة أخرى.", "The form could not be sent. Refresh the page and try again.");
