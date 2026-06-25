import { describe, expect, it } from "bun:test";
import { iso } from "./narrow";

/**
 * Eden's JSON parser revives recognized ISO timestamp strings into `Date`
 * objects. Boundary decoders must therefore treat string, epoch-number, and
 * Date representations as the same wire value.
 */

describe("iso", () => {
  it("keeps a valid ISO string canonical", () => {
    expect(iso("2026-11-09T12:17:20.047Z")).toBe("2026-11-09T12:17:20.047Z");
  });

  it("normalizes a Date revived by Eden", () => {
    expect(iso(new Date("2026-11-09T12:17:20.047Z"))).toBe("2026-11-09T12:17:20.047Z");
  });

  it("normalizes an epoch number", () => {
    expect(iso(0)).toBe("1970-01-01T00:00:00.000Z");
  });

  it("falls back when the wire value cannot name a moment", () => {
    expect(iso("not a date", "unavailable")).toBe("unavailable");
    expect(iso(new Date("not a date"))).toBe("");
    expect(iso({})).toBe("");
  });
});
