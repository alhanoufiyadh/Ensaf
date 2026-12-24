import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translateText } from "@/lib/translate/engine";
import { detectLanguage } from "@/lib/translate/detect";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { LONG, SHORT } from "./samples";

// Opt-in: calls the real Cloudflare free-plan models with fictional text only (about 400 Neurons for the whole file).
const run = process.env.LIVE_TRANSLATE === "1";
const env = (() => { try { return Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m![1], m![2].trim()])); } catch { return {}; } })();
const creds = { account: env.CF_ACCOUNT_ID, token: env.CF_API_TOKEN };
const out: unknown[] = [];

describe.skipIf(!run || !creds.account)("live translation, eight languages, both targets", () => {
  for (const from of Object.keys(SHORT)) for (const target of ["ar", "en"] as const) {
    if (from === target) continue;
    it(`${from} -> ${target}`, async () => {
      const src = SHORT[from as keyof typeof SHORT];
      expect(detectLanguage(src)?.code).toBe(from);
      const r = await translateText(src, target, { env: creds, source: from });
      const a = analyzeComplaint(r.text);
      const own = analyzeComplaint(src, { sourceLang: from }); // the original read directly, no translation
      out.push({ from, target, why: r.fallbackReason, model: r.model, fellBack: r.fellBack, ms: r.ms, neurons: Math.round(r.neurons * 10) / 10, missingNumbers: r.missingNumbers, text: r.text, original: { sector: own.sector?.code ?? null, category: own.category?.code ?? null, completeness: own.completeness }, refund: r.refundDropped, names: r.missingNames, partial: r.partial, len: r.lengthWarning, assistant: { sector: a.sector?.code ?? null, category: a.category?.code ?? null, completeness: a.completeness, missing: a.missing.map((m) => m.key), sensitive: a.sensitive.length } });
      expect(r.text.length).toBeGreaterThan(20);
      expect(r.missingNumbers).toEqual([]);
      writeFileSync("/private/tmp/claude-501/s/414872321956/scratchpad/live-results.json", JSON.stringify(out, null, 1));
    }, 60000);
  }
  it("long complaint with a national ID: identifier is masked in transit and restored", async () => {
    const src = LONG.ko + " 제 신분증 번호는 1012345678 입니다.";
    const r = await translateText(src, "ar", { env: creds });
    expect(r.text).toContain("1012345678");
    expect(r.lostIdentifiers).toEqual([]);
    out.push({ long: "ko->ar+id", model: r.model, ms: r.ms, missingNumbers: r.missingNumbers, text: r.text });
    writeFileSync("/private/tmp/claude-501/s/414872321956/scratchpad/live-results.json", JSON.stringify(out, null, 1));
  }, 60000);
});
