import { describe, expect, it } from "vitest";
import { newCode } from "@/lib/server/crypto";
import { normalizeCode } from "@/lib/validation";

describe("invite codes", () => {
  it("accepts invite codes however they are typed", () => {
    const code = newCode();
    expect(code).toMatch(/^[A-Z]+-[2-9A-Z]{4}$/);
    expect(normalizeCode(` ${code.toLowerCase().replace("-", " ")} `)).toBe(code);
  });
});
