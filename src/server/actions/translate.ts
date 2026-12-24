"use server";

import { createHash } from "node:crypto";
import { bi } from "@/lib/i18n/messages";
import { actionUser } from "@/server/auth/guards";
import { clientIp } from "@/server/auth/session";
import { hit, rateLimit, RATE_RULES, RateLimitError } from "@/server/services/abuse";
import { detectLanguage } from "@/lib/translate/detect";
import { SOURCE_CODES } from "@/lib/translate/languages";
import { translateText, diag, TranslateError, type Target } from "@/lib/translate/engine";
import { hasBudget, hasGroqCalls, recordUsage } from "@/server/services/translate-quota";

export type TranslateOutcome =
  | { ok: true; text: string; title?: string; detected: string | null; model: string; fellBack: boolean; missingNumbers: string[]; lostIdentifiers: string[]; missingNames: string[]; strayWords: string[]; refundDropped: boolean; lengthWarning: "short" | "long" | null; partial: boolean }
  | { ok: false; code: "invalid" | "same" | "rate" | "quota" | "unavailable" | "timeout" | "failed" | "auth"; message: string };

const MAX = { demo: 800, form: 3000 } as const;
const fail = (code: Extract<TranslateOutcome, { ok: false }>["code"], message: string): TranslateOutcome => ({ ok: false, code, message });

/**
 * Optional, user-triggered machine translation of a complaint. `demo` is the public homepage section (no account,
 * nothing stored, not logged); `form` is the signed-in beneficiary's complaint form. The text goes to Cloudflare
 * Workers AI with personal identifiers masked; credentials never leave the server.
 */
export async function translateAction(input: { text: string; title?: string; target: string; mode: "demo" | "form"; /** language the beneficiary says the text is in, when they corrected the detected one */ source?: string | null }): Promise<TranslateOutcome> {
  const mode = input.mode === "form" ? "form" : "demo";
  const target = input.target === "ar" || input.target === "en" ? (input.target as Target) : null;
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const title = mode === "form" && typeof input.title === "string" && input.title.trim() ? input.title.trim() : undefined;
  if (title && title.length > 150) return fail("invalid", bi("العنوان طويل للترجمة (الحد 150 حرفاً).", "The title is too long to translate (limit 150 characters)."));
  const chosen = typeof input.source === "string" && SOURCE_CODES.has(input.source) ? input.source : null;
  if (!target) return fail("invalid", bi("اختر لغة الترجمة: العربية أو الإنجليزية.", "Choose the translation language: Arabic or English."));
  if (text.length < 4) return fail("invalid", bi("اكتب نص الشكوى أولاً.", "Write the complaint text first."));
  if (text.length > MAX[mode]) return fail("invalid", bi(`النص طويل للترجمة (الحد ${MAX[mode]} حرفاً).`, `The text is too long to translate (limit ${MAX[mode]} characters).`));

  let who: string;
  try {
    if (mode === "form") {
      const me = await actionUser("BENEFICIARY");
      who = `u${me.id}`;
      if (process.env.RATE_LIMIT_DISABLED !== "true") {
        const wait = hit(`translateForm:${me.id}`, RATE_RULES.translateForm);
        if (wait > 0) throw new RateLimitError(bi(`طلبات ترجمة كثيرة. حاول بعد ${Math.max(1, Math.ceil(wait / 60))} دقيقة.`, `Too many translation requests. Try again in ${Math.max(1, Math.ceil(wait / 60))} min.`));
      }
    } else {
      await rateLimit("translateDemo");
      who = `ip${(await clientIp()) ?? "unknown"}`;
    }
  } catch (e) {
    if (e instanceof RateLimitError) return fail("rate", e.message);
    return fail("auth", bi("سجّل الدخول لاستخدام الترجمة.", "Sign in to use translation."));
  }

  const detected = chosen ? { code: chosen, confidence: "high" as const } : detectLanguage(text);
  if (detected?.code === target && detected.confidence === "high")
    return fail("same", bi("النص مكتوب بهذه اللغة بالفعل. اختر اللغة الأخرى أو أرسل الشكوى كما هي.", "The text is already in that language. Choose the other language or submit it as written."));

  // Each provider has its own limit: Cloudflare by daily Neurons, Groq by a conservative daily request cap. Only when neither can be asked is the daily limit reported.
  const cfOk = await hasBudget(mode, text.length), groqOk = await hasGroqCalls(mode);
  if (!cfOk && !groqOk) {
    diag({ origin: "ensaf-quota", status: null, errorCode: null, requestId: null, ms: 0, note: "daily limits reached; no external call made" });
    return fail("quota", bi("بلغت الترجمة حدّها اليومي المجاني. يمكنك إرسال الشكوى بلغتها الأصلية أو المحاولة غداً.", "Translation has reached today's free limit. You can submit the complaint in its original language or try again tomorrow."));
  }

  try {
    const r = await translateText(text, target, { title, source: detected?.code ?? null, allow: { cloudflare: cfOk, groq: groqOk }, dedupeKey: createHash("sha256").update(who).update(title ?? "").update("\u0001").update(text).update(chosen ?? "").digest("hex") });
    if (!r.cached) await recordUsage(mode, r.neurons, r.fellBack, r.provider);
    return { ok: true, text: r.text, title: r.title, detected: detected?.code ?? null, model: r.model, fellBack: r.fellBack, missingNumbers: r.missingNumbers, lostIdentifiers: r.lostIdentifiers, missingNames: r.missingNames, strayWords: r.strayWords, refundDropped: r.refundDropped, lengthWarning: r.lengthWarning, partial: r.partial };
  } catch (e) {
    const err = e instanceof TranslateError ? e : null;
    const spent = (e as { neurons?: number }).neurons ?? 0;
    if (spent > 0) await recordUsage(mode, spent, false).catch(() => {});
    if (err?.code === "unavailable") return fail("unavailable", bi("خدمة الترجمة غير مفعّلة على هذا الخادم.", "Translation is not enabled on this server."));
    if (err?.code === "timeout") return fail("timeout", bi("استغرقت الترجمة وقتاً طويلاً. حاول مرة أخرى أو أرسل الشكوى بلغتها الأصلية.", "Translation took too long. Try again or submit the complaint in its original language."));
    return fail("failed", bi("تعذّرت الترجمة الآن. يمكنك المحاولة مرة أخرى أو إرسال الشكوى بلغتها الأصلية.", "Translation failed just now. You can try again or submit the complaint in its original language."));
  }
}
