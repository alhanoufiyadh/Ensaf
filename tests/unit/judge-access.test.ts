import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));

const CODE = "unit-judge-code-9137";
const load = async () => { vi.resetModules(); return await import("@/server/auth/judge"); };

beforeEach(() => {
  jar.clear();
  process.env.JUDGE_PASS_SECRET = "x".repeat(40);
  process.env.JUDGE_CODE_HASHES = bcrypt.hashSync(CODE, 4);
  process.env.JUDGE_PASS_EPOCH = "1";
});
afterEach(() => { vi.useRealTimers(); delete process.env.JUDGE_PASS_SECRET; delete process.env.JUDGE_CODE_HASHES; delete process.env.JUDGE_PASS_EPOCH; });

describe("judges access", () => {
  it("accepts only the configured code and is off when nothing is configured", async () => {
    const j = await load();
    expect(await j.checkJudgeCode(CODE)).toBe(true);
    expect(await j.checkJudgeCode("wrong")).toBe(false);
    expect(await j.checkJudgeCode("")).toBe(false);
    delete process.env.JUDGE_CODE_HASHES;
    expect(j.judgeEnabled()).toBe(false);
    expect(await j.checkJudgeCode(CODE)).toBe(false);
  });
  it("supports several codes and revoking one by removing its hash", async () => {
    process.env.JUDGE_CODE_HASHES = [bcrypt.hashSync("code-a", 4), bcrypt.hashSync("code-b", 4)].join(",");
    let j = await load();
    expect(await j.checkJudgeCode("code-a")).toBe(true);
    expect(await j.checkJudgeCode("code-b")).toBe(true);
    process.env.JUDGE_CODE_HASHES = bcrypt.hashSync("code-b", 4);
    j = await load();
    expect(await j.checkJudgeCode("code-a")).toBe(false);
  });
  it("issues a pass that holds neither the code nor a password, and honours expiry, tampering and the revocation epoch", async () => {
    const j = await load();
    await j.grantJudgePass();
    const raw = jar.get(j.JUDGE_COOKIE)!;
    expect(raw).not.toContain(CODE);
    expect(await j.hasJudgePass()).toBe(true);
    jar.set(j.JUDGE_COOKIE, raw.slice(0, -2) + "xx");
    expect(await j.hasJudgePass()).toBe(false);
    jar.set(j.JUDGE_COOKIE, raw);
    process.env.JUDGE_PASS_EPOCH = "2"; // revoke every issued pass
    expect(await j.hasJudgePass()).toBe(false);
    process.env.JUDGE_PASS_EPOCH = "1";
    vi.useFakeTimers(); vi.setSystemTime(Date.now() + 13 * 3600_000);
    expect(await j.hasJudgePass()).toBe(false);
  });
  it("tickets are single-use, expire, are bound to the pass and cannot be altered", async () => {
    const j = await load();
    const t = j.makeTicket("admin@ensaf.test", "pass-1");
    expect(j.consumeTicket(t, "pass-2")).toBeNull();
    expect(j.consumeTicket(t.replace(/^./, "Z"), "pass-1")).toBeNull();
    expect(j.consumeTicket(t, "pass-1")).toBe("admin@ensaf.test");
    expect(j.consumeTicket(t, "pass-1")).toBeNull();
    const t2 = j.makeTicket("legal@ensaf.test", "pass-1");
    vi.useFakeTimers(); vi.setSystemTime(Date.now() + 3 * 60_000);
    expect(j.consumeTicket(t2, "pass-1")).toBeNull();
  });
});
