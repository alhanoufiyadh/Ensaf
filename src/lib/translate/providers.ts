// Low-level access to the two AI providers. Groq is the primary provider, Cloudflare Workers AI the independent
// fallback. Both are free plans: nothing here can bill. Credentials are read on the server only and are never logged.
// Each attempt writes one private diagnostic line (model, status, error code, request id, time) and nothing else.

export class TranslateError extends Error {
  constructor(public code: "unavailable" | "failed" | "timeout" | "same-language", message: string) { super(message); }
}
export type Transport = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown>; headers?: { get(n: string): string | null } }>;

export type Provider = "groq" | "cloudflare";
export type Attempt = { provider: Provider; model: string };

/** Qwen 3.8 is the same family the app's prompts and checks were tuned on; gpt-oss-120b is a strong, independent second choice on Groq. */
export const GROQ_PRIMARY = "qwen/qwen3.8-27b";
export const GROQ_SECOND = "openai/gpt-oss-120b";
export const CF_PRIMARY = "@cf/qwen/qwen3.8-27b";
export const CF_FALLBACK = "@cf/mistralai/mistral-small-3.1-24b-instruct";

export const apiBase = () => process.env.CF_API_BASE || "https://api.cloudflare.com/client/v4";
export const groqBase = () => process.env.GROQ_API_BASE || "https://api.groq.com/openai/v1";

export type Creds = { account?: string; token?: string; groq?: string };
export function credsFromEnv(): Creds {
  const e = process.env;
  return { account: e.CF_ACCOUNT_ID || e.CLOUDFLARE_ACCOUNT_ID, token: e.CF_API_TOKEN || e.CLOUDFLARE_API_TOKEN, groq: e.GROQ_API_KEY };
}

/** diag: one JSON line to the server log. Never any text, token or raw body. */
export function diag(o: Record<string, unknown>) { try { console.log("[translate-diag]", JSON.stringify(o)); } catch { /* logging must never affect a request */ } }

// ---- circuit breaker: after a refusal, a provider is not asked again until its pause ends (in memory, per server) ----
const pausedUntil = new Map<Provider, number>();
export const isPaused = (p: Provider) => (pausedUntil.get(p) ?? 0) > Date.now();
export const pauseSeconds = (p: Provider) => Math.max(0, Math.ceil(((pausedUntil.get(p) ?? 0) - Date.now()) / 1000));
export function pause(p: Provider, seconds: number) { pausedUntil.set(p, Date.now() + Math.min(Number(process.env.PROVIDER_PAUSE_CAP_S) || 3600, Math.max(1, seconds)) * 1000); }
export const resetPauses = () => pausedUntil.clear();

/** Which providers can be asked now, in order. `allow` lets the caller switch one off (for example, the daily Cloudflare budget is spent). */
export function attemptsFor(creds: Creds, opts: { breaker: boolean; allow?: { groq?: boolean; cloudflare?: boolean } }): Attempt[] {
  const out: Attempt[] = [];
  const ok = (p: Provider) => !opts.breaker || !isPaused(p);
  if (creds.groq && opts.allow?.groq !== false && ok("groq")) out.push({ provider: "groq", model: GROQ_PRIMARY }, { provider: "groq", model: GROQ_SECOND });
  if (creds.account && creds.token && opts.allow?.cloudflare !== false && ok("cloudflare")) out.push({ provider: "cloudflare", model: CF_PRIMARY }, { provider: "cloudflare", model: CF_FALLBACK });
  return out;
}

export type ChatInput = { messages: { role: "system" | "user"; content: string }[]; maxTokens: number; timeoutMs: number; promptChars: number };
export type ChatOutput = { out: string; tokensIn: number; tokensOut: number; ms: number };
export class ChatError extends TranslateError { constructor(code: TranslateError["code"], message: string, public status: number | null, public sentTokens: number) { super(code, message); } }

/** One request to one model. Throws ChatError. Pauses the provider on a refusal so the next request does not repeat it. */
export async function chat(a: Attempt, creds: Creds, input: ChatInput, send: Transport, breaker: boolean): Promise<ChatOutput> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), input.timeoutMs);
  const t0 = Date.now();
  const tag = { model: a.model, attempt: a.provider === "groq" && a.model === GROQ_PRIMARY ? "primary" : "fallback", provider: a.provider, origin: a.provider };
  const sentTokens = Math.ceil(input.promptChars / 2.2) + 260;
  try {
    let url: string, headers: Record<string, string>, body: Record<string, unknown>;
    if (a.provider === "groq") {
      url = `${groqBase()}/chat/completions`;
      headers = { Authorization: `Bearer ${creds.groq}`, "Content-Type": "application/json" };
      const gptOss = a.model.startsWith("openai/gpt-oss");
      body = { model: a.model, messages: input.messages, temperature: gptOss ? 0.2 : 0, max_completion_tokens: input.maxTokens + (gptOss ? 900 : 0), ...(gptOss ? { reasoning_effort: "low", include_reasoning: false } : { reasoning_effort: "none" }) };
    } else {
      url = `${apiBase()}/accounts/${creds.account}/ai/run/${a.model}`;
      headers = { Authorization: `Bearer ${creds.token}`, "Content-Type": "application/json" };
      body = { messages: input.messages, temperature: 0, max_tokens: input.maxTokens, ...(a.model === CF_PRIMARY ? { chat_template_kwargs: { enable_thinking: false } } : {}) };
    }
    const res = await send(url, { method: "POST", headers, body: JSON.stringify(body), signal: ctrl.signal });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const errs = (json?.errors as { code?: number; message?: string }[] | undefined) ?? (json?.error ? [json.error as { code?: number; message?: string }] : undefined);
    const header = (n: string) => res.headers?.get(n) ?? null;
    const requestId = errs?.[0]?.message?.match(/\(([0-9a-f-]{36})\)/)?.[1] ?? header("x-request-id") ?? header("cf-ray");
    diag({ ...tag, status: res.status, errorCode: errs?.[0]?.code ?? (json?.error as { code?: string } | undefined)?.code ?? null, requestId, ms: Date.now() - t0 });
    const result = a.provider === "groq" ? json : (json?.success ? (json.result as Record<string, unknown>) : null);
    if (!res.ok || !result) {
      if (breaker) {
        const retry = Number(header("retry-after"));
        if (res.status === 401 || res.status === 403) pause(a.provider, 3600);
        else if (res.status === 429) pause(a.provider, Number.isFinite(retry) && retry > 0 ? retry : a.provider === "cloudflare" ? 1800 : 120);
        else if (res.status >= 500) pause(a.provider, 60);
      }
      throw new ChatError("failed", `status ${res.status}`, res.status, 0);
    }
    const r = result as { response?: string; choices?: { message?: { content?: string | null } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    const out = String(r.response ?? r.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    return { out, tokensIn: r.usage?.prompt_tokens ?? sentTokens - 260 + 120, tokensOut: r.usage?.completion_tokens ?? Math.ceil(out.length / 2.2), ms: Date.now() - t0 };
  } catch (e) {
    if (e instanceof ChatError) throw e;
    const timeout = ctrl.signal.aborted;
    diag({ ...tag, status: null, errorCode: null, requestId: null, ms: Date.now() - t0, failure: timeout ? "timeout" : "network" });
    if (breaker) pause(a.provider, 60);
    // A request that was sent and then abandoned may still be billed for its input, so callers count it.
    throw new ChatError(timeout ? "timeout" : "failed", timeout ? "timeout" : "network", null, sentTokens);
  } finally { clearTimeout(timer); }
}
