import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRIMARY } from "@/lib/translate/engine";

// The server action, with its collaborators replaced so only its own decisions are tested.
const guards = vi.hoisted(() => ({ actionUser: vi.fn(), hit: vi.fn(), rateLimit: vi.fn(), hasBudget: vi.fn(), recordUsage: vi.fn(), translate: vi.fn() }));
vi.mock("@/server/auth/guards", () => ({ actionUser: guards.actionUser }));
vi.mock("@/server/auth/session", () => ({ clientIp: async () => "203.0.113.9" }));
vi.mock("@/server/services/abuse", () => ({ hit: guards.hit, rateLimit: guards.rateLimit, RATE_RULES: { translateForm: { limit: 15, windowMs: 3600000 } }, RateLimitError: class RateLimitError extends Error {} }));
vi.mock("@/server/services/translate-quota", () => ({ hasBudget: guards.hasBudget, hasGroqCalls: async () => false, recordUsage: guards.recordUsage }));
vi.mock("@/lib/translate/engine", async (orig) => ({ ...(await orig<typeof import("@/lib/translate/engine")>()), translateText: guards.translate }));

describe("translateAction", () => {
  const KO = "Sahab Telecom이 2026년 12월 15일에 같은 데이터 요금제에 대해 39 SAR을 두 번 청구했습니다.";
  const good = { text: "Charged twice", model: PRIMARY, fellBack: false, neurons: 30, ms: 1, missingNumbers: [], lostIdentifiers: [], missingNames: [], refundDropped: false, lengthWarning: null, partial: false, strayWords: [], title: "T" };
  beforeEach(() => { vi.clearAllMocks(); guards.actionUser.mockResolvedValue({ id: 7 }); guards.hit.mockReturnValue(0); guards.rateLimit.mockResolvedValue(undefined); guards.hasBudget.mockResolvedValue(true); guards.recordUsage.mockResolvedValue(undefined); guards.translate.mockResolvedValue(good); });
  it("refuses an unauthenticated or wrong-role caller in form mode before any external call", async () => {
    guards.actionUser.mockRejectedValue(new Error("forbidden"));
    const { translateAction } = await import("@/server/actions/translate");
    expect(await translateAction({ text: KO, target: "en", mode: "form" })).toMatchObject({ ok: false, code: "auth" });
    expect(guards.translate).not.toHaveBeenCalled();
  });
  it("only translates into Arabic or English, with bounded length, so it cannot be used as a general model endpoint", async () => {
    const { translateAction } = await import("@/server/actions/translate");
    expect(await translateAction({ text: KO, target: "fr", mode: "demo" })).toMatchObject({ code: "invalid" });
    expect(await translateAction({ text: KO, target: "en", mode: "demo", source: "xx" } as never)).toMatchObject({ ok: true }); // unknown source code is ignored
    expect(await translateAction({ text: "x".repeat(801), target: "en", mode: "demo" })).toMatchObject({ code: "invalid" });
    expect(await translateAction({ text: "x".repeat(3001), target: "en", mode: "form" })).toMatchObject({ code: "invalid" });
    expect(await translateAction({ text: KO, title: "y".repeat(151), target: "en", mode: "form" })).toMatchObject({ code: "invalid" });
  });
  it("ignores a title in the public demonstration", async () => {
    const { translateAction } = await import("@/server/actions/translate");
    await translateAction({ text: KO, title: "secret", target: "en", mode: "demo" });
    expect(guards.translate.mock.calls[0][2].title).toBeUndefined();
  });
  it("stops at an exhausted budget without calling the service, and a user correction of the language is honoured", async () => {
    const { translateAction } = await import("@/server/actions/translate");
    guards.hasBudget.mockResolvedValue(false);
    expect(await translateAction({ text: KO, target: "en", mode: "demo" })).toMatchObject({ code: "quota" });
    expect(guards.translate).not.toHaveBeenCalled();
    guards.hasBudget.mockResolvedValue(true);
    expect(await translateAction({ text: KO, target: "en", mode: "demo", source: "en" })).toMatchObject({ code: "same" });
  });
  it("records the usage of a failed call that was still billed", async () => {
    const { translateAction } = await import("@/server/actions/translate");
    const { TranslateError } = await import("@/lib/translate/engine");
    guards.translate.mockRejectedValue(Object.assign(new TranslateError("timeout", "t"), { neurons: 12 }));
    expect(await translateAction({ text: KO, target: "en", mode: "form" })).toMatchObject({ code: "timeout" });
    expect(guards.recordUsage).toHaveBeenCalledWith("form", 12, false);
  });
  it("applies the per-user limit in form mode and the per-IP limit in demo mode", async () => {
    const { translateAction } = await import("@/server/actions/translate");
    await translateAction({ text: KO, target: "en", mode: "form" });
    expect(guards.hit).toHaveBeenCalledWith("translateForm:7", expect.anything());
    await translateAction({ text: KO, target: "en", mode: "demo" });
    expect(guards.rateLimit).toHaveBeenCalledWith("translateDemo");
  });
});
