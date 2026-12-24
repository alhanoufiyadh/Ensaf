import { beforeEach, describe, expect, it, vi } from "vitest";
import { flatten } from "@/lib/assistant/generated";
import { FALLBACK } from "@/lib/translate/engine";

const mocks = vi.hoisted(() => ({ rateLimit: vi.fn(), hasNeurons: vi.fn(), recordUsage: vi.fn(), generate: vi.fn(), find: vi.fn(), upsert: vi.fn() }));
vi.mock("@/server/services/abuse", () => ({ rateLimit: mocks.rateLimit, RateLimitError: class RateLimitError extends Error {} }));
vi.mock("@/server/services/translate-quota", () => ({ hasNeurons: mocks.hasNeurons, hasGroqCalls: async () => false, recordUsage: mocks.recordUsage }));
vi.mock("@/lib/translate/ui-localize", () => ({ generateUiText: mocks.generate }));
vi.mock("@/lib/db", () => ({ db: { appSetting: { findUnique: mocks.find, upsert: mocks.upsert } } }));

describe("localizeAnalysisUi", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.resetModules(); mocks.rateLimit.mockResolvedValue(undefined); mocks.hasNeurons.mockResolvedValue(true); mocks.find.mockResolvedValue(null); mocks.generate.mockResolvedValue({ flat: flatten(), filled: 0, model: FALLBACK, neurons: 120, ms: 1, fellBack: false }); mocks.recordUsage.mockResolvedValue(undefined); });
  it("accepts only the languages that have no written dictionary, so it is not a general translation endpoint", async () => {
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    for (const lang of ["ar", "en", "ko", "xx", "", "fr; DROP TABLE"]) expect(await localizeAnalysisUi({ lang })).toMatchObject({ ok: false, code: "invalid" });
    expect(await localizeAnalysisUi({ lang: 5 } as never)).toMatchObject({ code: "invalid" });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("produces a language once, stores only generic labels, and serves repeats without another call", async () => {
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    expect(await localizeAnalysisUi({ lang: "th" })).toMatchObject({ ok: true, cached: false });
    expect(await localizeAnalysisUi({ lang: "th" })).toMatchObject({ ok: true, cached: true });
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.recordUsage).toHaveBeenCalledWith("demo", 120, false, undefined);
    const stored = JSON.parse(mocks.upsert.mock.calls[0][0].create.value);
    expect(Object.values(stored).join(" ")).not.toMatch(/Sahab|\d{10}/);
  });
  it("reads a stored copy from the database without calling the service", async () => {
    mocks.find.mockResolvedValue({ value: JSON.stringify(flatten()) });
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    expect(await localizeAnalysisUi({ lang: "vi" })).toMatchObject({ ok: true, cached: true });
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.recordUsage).not.toHaveBeenCalled();
  });
  it("shares one call between simultaneous requests for the same language", async () => {
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    await Promise.all([localizeAnalysisUi({ lang: "ru" }), localizeAnalysisUi({ lang: "ru" }), localizeAnalysisUi({ lang: "ru" })]);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("stops at the rate limit and at an exhausted daily budget before any external call", async () => {
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    mocks.hasNeurons.mockResolvedValue(false);
    expect(await localizeAnalysisUi({ lang: "tr" })).toMatchObject({ ok: false, code: "quota" });
    mocks.hasNeurons.mockResolvedValue(true);
    mocks.rateLimit.mockRejectedValue(new (class RateLimitError extends Error {})("x"));
    expect((await localizeAnalysisUi({ lang: "tr" })).ok).toBe(false);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("does not store an incomplete text, and still counts the cost of a failed attempt", async () => {
    const { localizeAnalysisUi } = await import("@/server/actions/localize");
    mocks.generate.mockResolvedValueOnce({ flat: flatten(), filled: 3, model: FALLBACK, neurons: 90, ms: 1, fellBack: false });
    expect(await localizeAnalysisUi({ lang: "es" })).toMatchObject({ ok: true });
    expect(mocks.upsert).not.toHaveBeenCalled();
    mocks.generate.mockRejectedValueOnce(Object.assign(new Error("boom"), { code: "timeout", neurons: 25 }));
    expect(await localizeAnalysisUi({ lang: "de" })).toMatchObject({ ok: false });
    expect(mocks.recordUsage).toHaveBeenLastCalledWith("demo", 25, false);
  });
});
