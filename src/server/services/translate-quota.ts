import "server-only";
import { db } from "@/lib/db";
import { projectNeurons } from "@/lib/translate/engine";

/**
 * Daily Neuron budget for the free Cloudflare plan (10,000 Neurons a day, resetting 00:00 UTC; past
 * that Cloudflare refuses requests and never bills on the Free plan). We stop earlier, at 9,000, and
 * keep the public demonstration to its own 2,500 so it can never starve signed-in beneficiaries.
 * Only counters are stored, never any complaint text.
 */
export const DAILY_BUDGET = 9000;
export const DEMO_BUDGET = 2500;
/** Groq's own free limits are per minute and per day by model and are not published as one number; this is a conservative request cap of ours (the service also pauses itself when Groq answers 429). */
export const GROQ_DAILY_CALLS = 500, GROQ_DEMO_CALLS = 120;
type Usage = { demo: number; form: number; calls: number; fallbacks: number; groq: number; groqDemo: number };
const key = () => `translate.usage.${new Date().toISOString().slice(0, 10)}`;
const empty = (): Usage => ({ demo: 0, form: 0, calls: 0, fallbacks: 0, groq: 0, groqDemo: 0 });

export async function readUsage(): Promise<Usage> {
  const row = await db.appSetting.findUnique({ where: { key: key() } });
  try { return { ...empty(), ...(row ? JSON.parse(row.value) : {}) }; } catch { return empty(); }
}

/** True when a request of this size still fits in the budget for its audience. */
export async function hasBudget(mode: "demo" | "form", chars: number) {
  const u = await readUsage();
  const need = projectNeurons(chars);
  if (u.demo + u.form + need > DAILY_BUDGET) return false;
  if (mode === "demo" && u.demo + need > DEMO_BUDGET) return false;
  return true;
}

/** True when Groq may still be asked today for this audience (counts requests, not Neurons). */
export async function hasGroqCalls(mode: "demo" | "form") {
  const u = await readUsage();
  return u.groq < GROQ_DAILY_CALLS && !(mode === "demo" && u.groqDemo >= GROQ_DEMO_CALLS);
}

/** Same protection for a request whose size is known (the generic interface text), so it also counts against the daily and demo budgets. */
export async function hasNeurons(mode: "demo" | "form", need: number) {
  const u = await readUsage();
  if (u.demo + u.form + need > DAILY_BUDGET) return false;
  return !(mode === "demo" && u.demo + need > DEMO_BUDGET);
}

export async function recordUsage(mode: "demo" | "form", neurons: number, fellBack: boolean, provider?: "groq" | "cloudflare") {
  const k = key();
  await db.$transaction(async (tx) => {
    const row = await tx.appSetting.findUnique({ where: { key: k } });
    let u = empty();
    try { u = { ...u, ...(row ? JSON.parse(row.value) : {}) }; } catch { /* start again */ }
    u[mode] += neurons; u.calls += 1; if (fellBack) u.fallbacks += 1;
    if (provider === "groq") { u.groq += 1; if (mode === "demo") u.groqDemo += 1; }
    const value = JSON.stringify(u);
    await tx.appSetting.upsert({ where: { key: k }, create: { key: k, value }, update: { value } });
  });
}
