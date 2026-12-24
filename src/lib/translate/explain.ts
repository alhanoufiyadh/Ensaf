import { createHash } from "node:crypto";
import { estimateNeurons, TranslateError, type Transport } from "./engine";
import { ChatError, attemptsFor, chat, credsFromEnv, isPaused, type Creds } from "./providers";
import { maskSensitive, restoreSensitive } from "./mask";
import { lengthRatioWarning, missingNumbers, unchangedFrom } from "./check";

/**
 * An explanation, in the beneficiary's language, of one official request from the authority. The request itself stays
 * the authoritative text; this is a machine translation shown next to it. Identifiers (phone, email, card, IBAN, ID)
 * and the beneficiary's own name are replaced by placeholders before anything leaves the server, and the result is
 * rejected, never shown, if any number or date of the request is missing from it.
 */
export const LANG_NAME: Record<string, string> = { ar: "Arabic", en: "English", ko: "Korean", zh: "Chinese", ja: "Japanese", hi: "Hindi", ur: "Urdu", fr: "French", es: "Spanish", de: "German", tr: "Turkish", id: "Indonesian", pt: "Portuguese", it: "Italian", th: "Thai", vi: "Vietnamese", he: "Hebrew", el: "Greek", ru: "Russian", bn: "Bengali", ta: "Tamil", fa: "Persian" };
export type Explained = { text: string; model: string; provider: "groq" | "cloudflare"; fellBack: boolean; neurons: number; cached: boolean };

const cache = new Map<string, { at: number; r: Explained }>();
const TTL = 30 * 60_000;

/** Replaces each given name (full name and every part of three letters or more) with a placeholder. */
export function maskNames(text: string, names: string[]): { text: string; map: Record<string, string> } {
  const map: Record<string, string> = {};
  let out = text, n = 0;
  const parts = [...new Set(names.flatMap((x) => [x, ...x.split(/\s+/)]).map((x) => x.trim()).filter((x) => x.length >= 3))].sort((a, b) => b.length - a.length);
  for (const p of parts) {
    const re = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
    out = out.replace(re, (m) => { const key = `ZZNAME${++n}ZZ`; map[key] = m; return key; });
  }
  return { text: out, map };
}

export function explainPrompt(lang: string) {
  return `You are a professional translator for a government complaints platform. Translate the official request below into ${LANG_NAME[lang] ?? lang}.
Rules: keep every number, date, amount, reference and instruction exactly as written; do not add, remove or soften anything; keep placeholders such as ZZNAME1ZZ or ZZPHONE1ZZ unchanged; write in ${LANG_NAME[lang] ?? lang} only; return only the translation, with no comments.`;
}

export async function explainText(text: string, lang: string, opts: { names?: string[]; transport?: Transport; env?: Creds; allow?: { groq?: boolean; cloudflare?: boolean } } = {}): Promise<Explained> {
  const key = createHash("sha256").update(lang).update("\u0001").update(text).digest("hex");
  const hit = cache.get(key);
  if (!opts.env && hit && Date.now() - hit.at < TTL) return { ...hit.r, cached: true };
  const breaker = !opts.env, creds = opts.env ?? credsFromEnv();
  const attempts = attemptsFor(creds, { breaker, allow: opts.allow });
  if (!attempts.length) throw new TranslateError(creds.groq || (creds.account && creds.token) ? "failed" : "unavailable", "not available");
  const send = opts.transport ?? ((url, init) => fetch(url, init));
  const byName = maskNames(text, opts.names ?? []);
  const masked = maskSensitive(byName.text);
  const map = { ...byName.map, ...masked.map };
  let spent = 0, last = new TranslateError("failed", "error");
  for (const [i, att] of attempts.entries()) {
    if (breaker && isPaused(att.provider)) continue;
    try {
      const r = await chat(att, creds, { messages: [{ role: "system", content: explainPrompt(lang) }, { role: "user", content: masked.text }], maxTokens: Math.min(2048, Math.ceil(text.length * 2.5) + 150), timeoutMs: 25000, promptChars: text.length }, send, breaker);
      if (att.provider === "cloudflare") spent += estimateNeurons(att.model, r.tokensIn || Math.ceil(text.length / 2), r.tokensOut || Math.ceil(r.out.length / 2));
      const restored = restoreSensitive(r.out.trim(), map);
      const out = restored.text.trim();
      if (!out || restored.lost.length) throw new TranslateError("failed", "empty or lost placeholder");
      if (unchangedFrom(text, out) || lengthRatioWarning(text, out) === "long") throw new TranslateError("failed", "implausible");
      if (missingNumbers(text, out).length) throw new TranslateError("failed", "a number or date is missing");
      const res: Explained = { text: out, model: att.model, provider: att.provider, fellBack: i > 0, neurons: spent, cached: false };
      if (!opts.env) cache.set(key, { at: Date.now(), r: res });
      return res;
    } catch (e) {
      if (e instanceof ChatError && att.provider === "cloudflare") spent += estimateNeurons(att.model, e.sentTokens || 300, 0);
      last = e instanceof TranslateError ? e : new TranslateError("failed", "error");
    }
  }
  throw Object.assign(last, { neurons: spent });
}
