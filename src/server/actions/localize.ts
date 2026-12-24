"use server";

import { bi } from "@/lib/i18n/messages";
import { db } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/server/services/abuse";
import { isGeneratedLang } from "@/lib/translate/languages";
import { generateUiText } from "@/lib/translate/ui-localize";
import { TranslateError } from "@/lib/translate/engine";
import { hasGroqCalls, hasNeurons, recordUsage } from "@/server/services/translate-quota";
import { KEYS, inflate, type Flat } from "@/lib/assistant/generated";
import type { Dict } from "@/lib/assistant/dictionary";

export type LocalizeOutcome =
  | { ok: true; dict: Dict; cached: boolean }
  | { ok: false; code: "invalid" | "rate" | "quota" | "unavailable" | "timeout" | "failed"; message: string };

const VERSION = 1; // raise it when the English dictionary changes, so the cached text is produced again
const cacheKey = (lang: string) => `ui.dict.v${VERSION}.${lang}`;
const memory = new Map<string, Flat>();
const inflight = new Map<string, Promise<LocalizeOutcome>>();
const fail = (code: Extract<LocalizeOutcome, { ok: false }>["code"], message: string): LocalizeOutcome => ({ ok: false, code, message });
const complete = (f: unknown): f is Flat => !!f && typeof f === "object" && KEYS.every((k) => typeof (f as Flat)[k] === "string");

/**
 * The analysis labels (sector names, missing-information texts, next steps …) in a language without a hand-written
 * dictionary. Only fixed English labels go to the translation service, never any complaint text, and the result is
 * stored so each language is produced once. Fresh requests share the daily quota and the rate limit.
 */
export async function localizeAnalysisUi(input: { lang: string }): Promise<LocalizeOutcome> {
  const lang = typeof input?.lang === "string" ? input.lang : "";
  if (!isGeneratedLang(lang)) return fail("invalid", bi("لغة غير مدعومة لعرض التحليل.", "This language is not available for the analysis display."));
  const mem = memory.get(lang);
  if (mem) return { ok: true, dict: inflate(mem), cached: true };
  const row = await db.appSetting.findUnique({ where: { key: cacheKey(lang) } });
  if (row) {
    try { const f = JSON.parse(row.value); if (complete(f)) { memory.set(lang, f); return { ok: true, dict: inflate(f), cached: true }; } } catch { /* produce it again */ }
  }
  const running = inflight.get(lang);
  if (running) return running;
  const p = produce(lang).finally(() => inflight.delete(lang));
  inflight.set(lang, p);
  return p;
}

async function produce(lang: string): Promise<LocalizeOutcome> {
  try { await rateLimit("localizeUi"); } catch (e) {
    if (e instanceof RateLimitError) return fail("rate", e.message);
    return fail("failed", bi("تعذّر تجهيز لغة التحليل.", "The analysis language could not be prepared."));
  }
  // A generous projection of the cost (about 250 Neurons on the cheaper model), checked before any external call.
  const cfOk = await hasNeurons("demo", 400), groqOk = await hasGroqCalls("demo");
  if (!cfOk && !groqOk) return fail("quota", bi("بلغت الترجمة حدّها اليومي المجاني، فيظهر التحليل بلغة الواجهة. التحليل نفسه لم يتغيّر.", "Translation has reached today's free limit, so the analysis is shown in the interface language. The analysis itself is unchanged."));
  try {
    const r = await generateUiText(lang, { allow: { cloudflare: cfOk, groq: groqOk } });
    await recordUsage("demo", r.neurons, r.fellBack, r.provider);
    // A text with filled-in English lines is shown but not stored, so the next visit tries again for the missing ones.
    if (r.filled === 0) {
      const value = JSON.stringify(r.flat);
      await db.appSetting.upsert({ where: { key: cacheKey(lang) }, create: { key: cacheKey(lang), value }, update: { value } });
      memory.set(lang, r.flat);
    }
    return { ok: true, dict: inflate(r.flat), cached: false };
  } catch (e) {
    const spent = (e as { neurons?: number }).neurons ?? 0;
    if (spent > 0) await recordUsage("demo", spent, false).catch(() => {});
    const code = e instanceof TranslateError ? e.code : "failed";
    if (code === "unavailable") return fail("unavailable", bi("خدمة الترجمة غير مفعّلة على هذا الخادم.", "Translation is not enabled on this server."));
    if (code === "timeout") return fail("timeout", bi("استغرق تجهيز لغة التحليل وقتاً طويلاً. يظهر التحليل بلغة الواجهة.", "Preparing the analysis language took too long. The analysis is shown in the interface language."));
    return fail("failed", bi("تعذّر تجهيز لغة التحليل الآن. يظهر التحليل بلغة الواجهة.", "The analysis language could not be prepared just now. The analysis is shown in the interface language."));
  }
}
