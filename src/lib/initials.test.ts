/**
 * initials.test.ts — the avatar circle's two letters.
 *
 * The Settings › Profile preview and the sidebar/bubble circle derive initials the
 * same way, so the rule is tested once here: first + last word of a multi-word
 * name, the first two letters of a single word, and the caller's fallback when
 * there is no name. The fallback is returned verbatim — it is usually already the
 * email's first two letters, upper-cased by the caller.
 */
import { describe, expect, it } from "bun:test";
import { initialsOf } from "./initials";

describe("initialsOf", () => {
  it("takes the first and last word of a multi-word name", () => {
    expect(initialsOf("Ada Lovelace", "xx")).toBe("AL");
    expect(initialsOf("Ada Byron King Lovelace", "xx")).toBe("AL");
  });

  it("takes the first two letters of a single word", () => {
    expect(initialsOf("Ada", "xx")).toBe("AD");
    expect(initialsOf("a", "xx")).toBe("A");
  });

  it("returns the fallback when the name is empty or only whitespace", () => {
    expect(initialsOf("", "fb")).toBe("fb");
    expect(initialsOf("   ", "fb")).toBe("fb");
  });

  it("ignores leading, trailing and repeated whitespace", () => {
    expect(initialsOf("  ada   lovelace  ", "xx")).toBe("AL");
  });

  it("upper-cases the letters it derives", () => {
    expect(initialsOf("ada lovelace", "xx")).toBe("AL");
  });
});
