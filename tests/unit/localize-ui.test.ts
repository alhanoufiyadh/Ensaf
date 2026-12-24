import { beforeEach, describe, expect, it, vi } from "vitest";
import { KEYS, flatten, inflate, parseReply, requestBody, requestPrompt } from "@/lib/assistant/generated";
import { generateUiText, UI_MODELS } from "@/lib/translate/ui-localize";
import { GROQ_PRIMARY } from "@/lib/translate/providers";
import { FALLBACK, PRIMARY, type Transport } from "@/lib/translate/engine";
import { DICTIONARY } from "@/lib/assistant/dictionary";

// A fake translation: every English line becomes "[xx] <English>", with the Thai script marker added so the script check passes.
const reply = (code: string, drop: number[] = []) => KEYS.map((k, i) => `${i}|${code === "th" ? "ไทย " : ""}${flatten()[k]}`).filter((_, i) => !drop.includes(i)).join("\n");
const ok = (text: string, tokens = { prompt_tokens: 600, completion_tokens: 700 }): ReturnType<Transport> => Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, result: { response: text, usage: tokens } }) } as never);
const env = { account: "a", token: "t" };

describe("generated analysis dictionary", () => {
  it("flattens and re-inflates the English dictionary without loss", () => {
    expect(inflate(flatten())).toEqual(DICTIONARY.en);
    expect(KEYS.length).toBeGreaterThan(60);
  });
  it("sends only the fixed English labels, never a complaint, and keeps placeholders in the instructions", () => {
    const body = requestBody();
    expect(body).toContain("Telecommunications");
    expect(body).not.toMatch(/Sahab|SAR \d|\d{10}/);
    expect(requestPrompt("th")).toContain("Thai");
    expect(requestPrompt("th")).toContain("{w}");
  });
  it("falls back to English for lines that are missing, lost a placeholder, or are in the wrong script", () => {
    const lines = reply("th").split("\n");
    const iTie = KEYS.indexOf("ui.reasonSector");
    lines[iTie] = `${iTie}|ไทย without placeholders`;
    lines[0] = "0|English only";
    const { flat, filled } = parseReply(lines.join("\n"), "th");
    expect(filled).toBe(2);
    expect(flat["ui.reasonSector"]).toBe(flatten()["ui.reasonSector"]);
    expect(flat[KEYS[3]]).toMatch(/^ไทย/);
  });
});

describe("generateUiText", () => {
  beforeEach(() => vi.clearAllMocks());
  it("uses the cheaper model first and reports the estimated cost", async () => {
    const sent: string[] = [];
    const r = await generateUiText("th", { env, transport: (url) => { sent.push(url); return ok(reply("th")); } });
    expect(sent).toHaveLength(6); // six slices at once, all on the cheaper model
    expect(sent.every((u) => u.includes(FALLBACK))).toBe(true); // Cloudflare only (no Groq key passed): the cheaper model first
    expect(UI_MODELS[0]).toBe(GROQ_PRIMARY); // with a Groq key, Groq goes first
    expect(UI_MODELS.indexOf(FALLBACK)).toBeLessThan(UI_MODELS.indexOf(PRIMARY));
    expect(r).toMatchObject({ filled: 0, fellBack: false });
    expect(r.neurons).toBeGreaterThan(50);
  });
  it("falls back to Qwen when the first answer is mostly unusable, and bills both attempts", async () => {
    let n = 0;
    const r = await generateUiText("th", { env, transport: (url) => (n++ < 6 ? ok("nothing useful") : ok(reply("th"))) });
    expect(r.fellBack).toBe(true);
    expect(UI_MODELS.at(-1)).toBe(PRIMARY);
    expect(r.neurons).toBeGreaterThan(100);
  });
  it("fails with the neurons spent when both attempts fail, so the quota still counts them", async () => {
    await expect(generateUiText("th", { env, transport: () => ok("x") })).rejects.toMatchObject({ code: "failed", neurons: expect.any(Number) });
  });
  it("is unavailable without credentials", async () => {
    await expect(generateUiText("th", { env: { account: "", token: "" } })).rejects.toMatchObject({ code: "unavailable" });
  });
});

