"use server";

import { bi } from "@/lib/i18n/messages";
import { db } from "@/lib/db";
import { actionUser } from "@/server/auth/guards";
import { hit, RATE_RULES } from "@/server/services/abuse";
import { SOURCE_CODES } from "@/lib/translate/languages";
import { explainText } from "@/lib/translate/explain";
import { TranslateError } from "@/lib/translate/engine";
import { hasBudget, hasGroqCalls, recordUsage } from "@/server/services/translate-quota";

export type ExplainOutcome = { ok: true; text: string; cached: boolean } | { ok: false; code: "invalid" | "rate" | "quota" | "failed"; message: string };
const fail = (code: Extract<ExplainOutcome, { ok: false }>["code"], message: string): ExplainOutcome => ({ ok: false, code, message });

/**
 * On request only. The text comes from the database (never from the browser), only for a request addressed to this
 * beneficiary on their own complaint, so nobody can use it to translate arbitrary text. Names and identifiers are
 * masked before the text is sent; nothing is stored.
 */
export async function explainRequestAction(input: { requestId: number; lang: string }): Promise<ExplainOutcome> {
  const lang = typeof input?.lang === "string" && SOURCE_CODES.has(input.lang) ? input.lang : "";
  const id = Number(input?.requestId);
  if (!lang || !Number.isInteger(id)) return fail("invalid", bi("طلب غير صالح.", "Invalid request."));
  let me;
  try { me = await actionUser("BENEFICIARY"); } catch { return fail("invalid", bi("سجّل الدخول أولاً.", "Sign in first.")); }
  const r = await db.infoRequest.findFirst({ where: { id, targetType: "BENEFICIARY", complaint: { beneficiaryId: me.id } }, select: { question: true } });
  if (!r) return fail("invalid", bi("طلب غير صالح.", "Invalid request."));
  if (process.env.RATE_LIMIT_DISABLED !== "true" && hit(`translateForm:${me.id}`, RATE_RULES.translateForm) > 0) return fail("rate", bi("طلبات ترجمة كثيرة. حاول لاحقًا.", "Too many translation requests. Try again later."));
  const text = r.question.slice(0, 1500);
  const cfOk = await hasBudget("form", text.length), groqOk = await hasGroqCalls("form");
  if (!cfOk && !groqOk) return fail("quota", bi("بلغت الترجمة حدّها اليومي المجاني.", "Translation has reached today's free limit."));
  try {
    const x = await explainText(text, lang, { names: [me.fullName, (me as { fullNameEn?: string | null }).fullNameEn ?? ""].filter(Boolean), allow: { groq: groqOk, cloudflare: cfOk } });
    if (!x.cached) await recordUsage("form", x.neurons, x.fellBack, x.provider);
    return { ok: true, text: x.text, cached: x.cached };
  } catch (e) {
    const spent = (e as { neurons?: number }).neurons ?? 0;
    if (spent > 0) await recordUsage("form", spent, false).catch(() => {});
    return fail("failed", e instanceof TranslateError ? bi("تعذّرت الترجمة الآن.", "Translation failed just now.") : bi("تعذّرت الترجمة الآن.", "Translation failed just now."));
  }
}
