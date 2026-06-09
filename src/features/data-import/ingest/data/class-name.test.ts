/**
 * class-name.test.ts — the constraint that decides whether an import can be sent.
 *
 * Weaviate rejects a class name that does not start with a capital letter or
 * contains anything outside `[A-Za-z0-9_]`, and the name is written on the first
 * keystroke rather than at submit — so this function runs against half-typed
 * input, spaces, accents and emoji, and has to return something usable each time.
 */

import { describe, expect, it } from "bun:test";
import { FALLBACK_PREFIX, MAX_CLASS_NAME, sanitizeClassName } from "./class-name";

describe("sanitizeClassName", () => {
  it("keeps a name that is already valid", () => {
    expect(sanitizeClassName("Finance_Docs_2024", 0)).toBe("Finance_Docs_2024");
  });

  it("capitalises the first letter, which Weaviate requires", () => {
    expect(sanitizeClassName("finance", 0)).toBe("Finance");
    expect(sanitizeClassName("_report", 0)).toBe("Report");
  });

  it("replaces runs of non-alphanumerics with one underscore", () => {
    expect(sanitizeClassName("my docs", 0)).toBe("My_docs");
    // The trailing ")" leaves a trailing underscore; the backend keeps it too.
    expect(sanitizeClassName("q1 - final (v2)", 0)).toBe("Q1_final_v2_");
    expect(sanitizeClassName("Héllo Wörld", 0)).toBe("H_llo_W_rld");
  });

  it("strips leading underscores and digits instead of capitalising them", () => {
    // The strip runs before the capitalisation, so "2024 report" loses the year
    // rather than becoming "2024_report" — which Weaviate would reject.
    expect(sanitizeClassName("2024 report", 0)).toBe("Report");
    expect(sanitizeClassName("__init", 0)).toBe("Init");
  });

  it("trims before doing anything else", () => {
    expect(sanitizeClassName("   spaced   ", 0)).toBe("Spaced");
  });

  it("falls back to a timestamped name when nothing usable is left", () => {
    expect(sanitizeClassName("", 1700000000000)).toBe(`${FALLBACK_PREFIX}1700000000000`);
    expect(sanitizeClassName("   ", 7)).toBe(`${FALLBACK_PREFIX}7`);
    expect(sanitizeClassName("!!!", 7)).toBe(`${FALLBACK_PREFIX}7`);
    // Digits alone strip to nothing, which is the same empty result.
    expect(sanitizeClassName("12345", 7)).toBe(`${FALLBACK_PREFIX}7`);
  });

  it("clamps to the longest name Weaviate accepts", () => {
    const long = "a".repeat(MAX_CLASS_NAME + 50);
    const result = sanitizeClassName(long, 0);
    expect(result.length).toBe(MAX_CLASS_NAME);
    expect(result[0]).toBe("A");
  });

  it("is idempotent, so re-sanitising a stored name changes nothing", () => {
    // The page re-runs it on every keystroke, including a keystroke that follows
    // its own output.
    const once = sanitizeClassName("q1 - final (v2)", 0);
    expect(sanitizeClassName(once, 0)).toBe(once);
    expect(sanitizeClassName(sanitizeClassName("my docs", 0), 0)).toBe("My_docs");
  });
});
