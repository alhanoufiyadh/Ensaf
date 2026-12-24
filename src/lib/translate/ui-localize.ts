import { estimateNeurons, TranslateError, type Transport } from "./engine";
import { CF_FALLBACK, CF_PRIMARY, GROQ_PRIMARY, GROQ_SECOND, ChatError, attemptsFor, chat, credsFromEnv, type Attempt, type Creds } from "./providers";
import { KEYS, parseReply, requestBody, requestPrompt, type Flat } from "@/lib/assistant/generated";

/**
 * Produces the analysis interface text for one language from the fixed English labels. Groq goes first (fast, and
 * Qwen 3.8 handles many languages), then Cloudflare, cheaper model first because the output is long (about 90 short
 * lines) and Qwen's output tokens cost about six times as much there. No complaint text is involved.
 */
export const UI_MODELS = [GROQ_PRIMARY, GROQ_SECOND, CF_FALLBACK, CF_PRIMARY] as const;
const MIN_VALID = 0.9;

const SLICES = 6;
async function slice(att: Attempt, code: string, from: number, to: number, creds: Creds, send: Transport, timeoutMs: number, breaker: boolean): Promise<{ text: string; neurons: number; error?: TranslateError }> {
  const lines = to - from;
  const messages = [{ role: "system" as const, content: requestPrompt(code) }, { role: "user" as const, content: requestBody(from, to) }];
  try {
    const r = await chat(att, creds, { messages, maxTokens: Math.min(4096, lines * 90 + 200), timeoutMs, promptChars: 600 }, send, breaker);
    return { text: r.out, neurons: att.provider === "cloudflare" ? estimateNeurons(att.model, r.tokensIn || 600, r.tokensOut || Math.ceil(r.out.length / 2)) : 0 };
  } catch (e) {
    const err = e instanceof TranslateError ? e : new TranslateError("failed", "error");
    return { text: "", neurons: att.provider === "cloudflare" && e instanceof ChatError ? estimateNeurons(att.model, e.sentTokens || 600, 0) : 0, error: err };
  }
}

export type UiResult = { flat: Flat; filled: number; model: string; neurons: number; ms: number; fellBack: boolean; provider?: "groq" | "cloudflare" };

export async function generateUiText(code: string, opts: { transport?: Transport; env?: Creds; timeoutMs?: number; allow?: { groq?: boolean; cloudflare?: boolean } } = {}): Promise<UiResult> {
  const breaker = !opts.env;
  const creds = opts.env ?? credsFromEnv();
  const order = new Map<string, number>(UI_MODELS.map((m, i) => [m, i]));
  const attempts = attemptsFor(creds, { breaker, allow: opts.allow }).sort((x, y) => (order.get(x.model) ?? 9) - (order.get(y.model) ?? 9));
  if (!attempts.length) throw new TranslateError(creds.groq || (creds.account && creds.token) ? "failed" : "unavailable", "not configured or paused");
  const send = opts.transport ?? ((url, init) => fetch(url, init));
  let spent = 0;
  let last: TranslateError = new TranslateError("failed", "error");
  for (const [i, att] of attempts.entries()) {
    const t0 = Date.now();
    // The labels go out in a few slices at the same time, so the person waits for one short answer, not one long one.
    const size = Math.ceil(KEYS.length / SLICES);
    const parts = await Promise.all(Array.from({ length: SLICES }, (_, n) => slice(att, code, n * size, Math.min(KEYS.length, (n + 1) * size), creds, send, opts.timeoutMs ?? 25000, breaker)));
    spent += parts.reduce((a, x) => a + x.neurons, 0);
    last = parts.find((x) => x.error)?.error ?? last;
    const { flat, filled } = parseReply(parts.map((x) => x.text).join("\n"), code);
    if (1 - filled / KEYS.length >= MIN_VALID) return { flat, filled, model: att.model, provider: att.provider, neurons: spent, ms: Date.now() - t0, fellBack: i > 0 };
    if (!parts.some((x) => x.error)) last = new TranslateError("failed", "incomplete");
  }
  throw Object.assign(last, { neurons: spent });
}
