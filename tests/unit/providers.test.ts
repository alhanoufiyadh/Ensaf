import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearTranslationCache, translateText, TranslateError } from "@/lib/translate/engine";
import { resetPauses, isPaused } from "@/lib/translate/providers";

// Groq first, Cloudflare second. A fake transport answers per provider; nothing leaves the machine.
const JA = "料金が二重に請求されました。返金をお願いします。";
const AR = "تم تحصيل الرسوم مرتين. أرجو استرداد المبلغ.";
type Mode = "ok" | "429" | "500";
let mode: { groq: Mode; cf: Mode };
const urls: string[] = [];
const answer = (m: Mode, cf: boolean) => m === "ok"
  ? { ok: true, status: 200, json: async () => (cf ? { success: true, result: { response: `<description>${AR}</description>`, usage: { prompt_tokens: 100, completion_tokens: 50 } } } : { choices: [{ message: { content: `<description>${AR}</description>` } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }) }
  : { ok: false, status: Number(m), json: async () => (cf ? { success: false, errors: [{ code: 4006, message: "limit" }] } : { error: { code: "rate_limit_exceeded" } }), headers: { get: (n: string) => (n === "retry-after" ? "30" : null) } };
const transport = async (url: string) => { urls.push(url); return answer(url.includes("groq") ? mode.groq : mode.cf, !url.includes("groq")); };
const run = (text = JA) => translateText(text, "ar", { transport, source: "ja" });

beforeEach(() => {
  process.env.GROQ_API_KEY = "test-groq"; process.env.CF_ACCOUNT_ID = "acct"; process.env.CF_API_TOKEN = "tok";
  mode = { groq: "ok", cf: "ok" }; urls.length = 0; resetPauses(); clearTranslationCache(); vi.spyOn(console, "log").mockImplementation(() => {});
});
const calls = (p: string) => urls.filter((u) => u.includes(p)).length;

describe("provider order, fallback, pause and cache", () => {
  it("answers from Groq first and never touches Cloudflare when Groq works", async () => {
    const r = await run();
    expect(r).toMatchObject({ provider: "groq", fellBack: false, neurons: 0 });
    expect(calls("groq")).toBe(1); expect(calls("cloudflare")).toBe(0);
  });
  it("falls back to Cloudflare when Groq is refused, asks Groq once only, and pauses it", async () => {
    mode.groq = "429";
    const r = await run();
    expect(r).toMatchObject({ provider: "cloudflare", fellBack: true });
    expect(calls("groq")).toBe(1); // the second Groq model is not tried after a refusal
    expect(isPaused("groq")).toBe(true);
  });
  it("does not ask a paused provider again on the next request", async () => {
    mode.groq = "429";
    await run(); urls.length = 0;
    await run(JA + "。"); // different text, so not the cache
    expect(calls("groq")).toBe(0); expect(calls("cloudflare")).toBe(1);
  });
  it("falls back to Groq when Cloudflare is the one that fails (Groq is first, so Cloudflare is not asked at all)", async () => {
    mode.cf = "429";
    const r = await run();
    expect(r.provider).toBe("groq"); expect(calls("cloudflare")).toBe(0);
  });
  it("uses Cloudflare's own result when Groq answers with a server error, then recovers", async () => {
    mode.groq = "500";
    expect((await run()).provider).toBe("cloudflare");
  });
  it("when both providers refuse it fails once, and the next request makes no external call at all", async () => {
    mode = { groq: "429", cf: "429" };
    await expect(run()).rejects.toBeInstanceOf(TranslateError);
    const first = urls.length; expect(calls("groq")).toBe(1); expect(calls("cloudflare")).toBe(1);
    await expect(run(JA + "!")).rejects.toBeInstanceOf(TranslateError);
    expect(urls.length).toBe(first); // paused: nothing sent
  });
  it("serves the same text from the memory cache without another request", async () => {
    await run(); const n = urls.length;
    const again = await run();
    expect(again.cached).toBe(true); expect(urls.length).toBe(n);
  });
  it("can be told to skip a provider (for example when the Cloudflare daily budget is spent)", async () => {
    mode.groq = "429";
    await expect(translateText(JA, "ar", { transport, source: "ja", allow: { cloudflare: false } })).rejects.toBeInstanceOf(TranslateError);
    expect(calls("cloudflare")).toBe(0);
  });
});
