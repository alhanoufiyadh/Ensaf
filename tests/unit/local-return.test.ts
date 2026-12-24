import { describe, expect, it } from "vitest";
import { localReturnPath } from "../../src/lib/local-return";

describe("login destinations", () => {
  it("keeps the requested internal route and its query", () => {
    const url = "/beneficiary/complaints/new?sector=TELECOM";
    expect(localReturnPath(url)).toBe(url);
  });
  it("rejects alternative origins and malformed separators", () => {
    for (const url of ["//example.invalid", "https://example.invalid", "/\\example.invalid", "/\texample.invalid"]) {
      expect(localReturnPath(url)).toBeNull();
    }
  });
});
