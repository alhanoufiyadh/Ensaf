import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/session", () => ({ clientIp: async () => "203.0.113.7" }));
const { hit, isBot } = await import("@/server/services/abuse");

describe("rate limit window", () => {
  it("allows up to the limit, then reports the wait, then frees the slot after the window", () => {
    const rule = { limit: 3, windowMs: 1000 };
    expect([hit("k", rule, 0), hit("k", rule, 100), hit("k", rule, 200)]).toEqual([0, 0, 0]);
    expect(hit("k", rule, 300)).toBe(1);
    expect(hit("k", rule, 1001)).toBe(0);
    expect(hit("other", rule, 300)).toBe(0);
  });
  it("flags a filled honeypot only", () => {
    const fd = new FormData();
    expect(isBot(fd)).toBe(false);
    fd.set("website", "   ");
    expect(isBot(fd)).toBe(false);
    fd.set("website", "http://spam.test");
    expect(isBot(fd)).toBe(true);
  });
});
