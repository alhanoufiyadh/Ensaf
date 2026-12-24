import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translateText } from "@/lib/translate/engine";
import { generateUiText } from "@/lib/translate/ui-localize";
import { analyzeComplaint } from "@/lib/assistant/analyze";
import { flatten, KEYS } from "@/lib/assistant/generated";
import { localizeAnalysis } from "@/lib/assistant/view";
import { inflate } from "@/lib/assistant/generated";
import { EXTENDED_LANGS } from "@/lib/translate/languages";
import { SAMPLES } from "../fixtures/complaints";

// Opt-in (LIVE_TRANSLATE=1): the real free-plan models, fictional text only. Generating one interface text costs about
// 150-250 Neurons; one translation about 35.
const run = process.env.LIVE_TRANSLATE === "1";
const env = (() => { try { return Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m![1], m![2].trim()])); } catch { return {} as Record<string, string>; } })();
const creds = { account: env.CF_ACCOUNT_ID, token: env.CF_API_TOKEN };
const OUT = "/private/tmp/claude-501/s/414872321956/scratchpad/extended-live.json";
const out: Record<string, unknown>[] = [];
const save = () => writeFileSync(OUT, JSON.stringify(out, null, 1));
const only = (process.env.LIVE_LANGS ?? "").split(",").filter(Boolean);
const langs = EXTENDED_LANGS.filter((l) => !only.length || only.includes(l));

describe.skipIf(!run || !creds.account)("ten more languages, live", () => {
  for (const lang of langs) {
    it(`${lang}: generated interface text, then both translations`, async () => {
      const ui = await generateUiText(lang, { env: creds });
      const dict = inflate(ui.flat);
      const view = localizeAnalysis(analyzeComplaint(SAMPLES[lang]), dict);
      const en = localizeAnalysis(analyzeComplaint(SAMPLES[lang]), "en");
      const row: Record<string, unknown> = { lang, ui: { model: ui.model, ms: ui.ms, neurons: Math.round(ui.neurons), filled: ui.filled, of: KEYS.length, sector: view.sector, category: view.category, subcategory: view.subcategory, band: view.band, missing: view.missing.map((m) => m.label).slice(0, 2), sample: [dict.ui.completeness, dict.ui.nextTitle] } };
      for (const target of ["ar", "en"] as const) {
        const r = await translateText(SAMPLES[lang], target, { env: creds, source: lang });
        row[target] = { model: r.model, ms: r.ms, neurons: Math.round(r.neurons * 10) / 10, why: r.fallbackReason, missingNumbers: r.missingNumbers, names: r.missingNames, refundDropped: r.refundDropped, text: r.text };
        expect(r.missingNumbers).toEqual([]);
      }
      out.push(row); save();
      expect(ui.filled).toBeLessThanOrEqual(Math.floor(KEYS.length * 0.1));
      expect(view.sector).not.toBe(en.sector); // shown in the language, not the English fallback
      expect(flatten()).toBeTruthy();
    }, 120000);
  }
});
