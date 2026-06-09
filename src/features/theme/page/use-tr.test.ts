/**
 * use-tr.test.ts — the "did this key resolve?" rule.
 *
 * `t()` answers with the key itself when a locale has no entry, so every caller
 * that wants an English fallback has to compare. Doing that comparison inline at
 * forty call sites is how one of them ends up comparing against the fallback
 * instead of the key, which silently blanks the row in every language. It is one
 * function now, and these are its edge cases.
 */

import { describe, expect, it } from "bun:test";
import { translateOr, type Translate } from "./use-tr";

/** A `t` backed by a fixed dictionary, returning the key for anything absent. */
function dictionary(entries: Record<string, string>): Translate {
  return (key) => entries[key] ?? key;
}

describe("translateOr", () => {
  it("returns the translation when the key resolves", () => {
    expect(
      translateOr(dictionary({ "settings.theme.title": "Tema" }), "settings.theme.title", "Theme"),
    ).toBe("Tema");
  });

  it("returns the fallback when the key is missing", () => {
    expect(translateOr(dictionary({}), "settings.theme.title", "Theme")).toBe("Theme");
  });

  it("returns a resolved translation that happens to equal the fallback", () => {
    // The comparison is against the key, never against the English text, so a
    // locale that translates a key to the same word still counts as translated.
    const t = dictionary({ "settings.theme.title": "Theme" });
    expect(translateOr(t, "settings.theme.title", "Theme")).toBe("Theme");
  });

  it("treats an empty translation as resolved", () => {
    // A locale that deliberately blanks a label must not be overridden.
    expect(translateOr(dictionary({ k: "" }), "k", "Fallback")).toBe("");
  });

  it("asks for the key it was given, verbatim", () => {
    const asked: string[] = [];
    translateOr(
      (key) => {
        asked.push(key);
        return key;
      },
      "settings.theme.wl.brandName",
      "Brand Name",
    );
    expect(asked).toEqual(["settings.theme.wl.brandName"]);
  });

  it("does not interpolate the fallback", () => {
    // Fallbacks are literal English; `{brand}` in a locale string is the
    // provider's job, and leaking a placeholder here would be a bug.
    expect(translateOr(dictionary({}), "k", "Replaces '{brand}' throughout the UI")).toBe(
      "Replaces '{brand}' throughout the UI",
    );
  });
});
