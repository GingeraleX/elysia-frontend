import { describe, expect, it } from "bun:test";
import { detectFieldDisplayTypes } from "./field-display-types";

/**
 * Characterisation for the mapping step's pure detector.
 *
 * The import wizard offers this list as the pre-filled selection for every
 * column, and the user rarely edits the defaults — a field misclassified
 * here shows up as the wrong renderer on the workspace, not as an error.
 * Splitting the detector out of the React component makes it a subject for
 * these cases; before the split it could only be exercised through the full
 * wizard.
 */

describe("detectFieldDisplayTypes", () => {
  it("reads the image keywords through any separator", () => {
    for (const name of [
      "image",
      "img",
      "photo",
      "picture",
      "thumbnail",
      "avatar",
      "banner",
      "cover",
    ]) {
      expect(detectFieldDisplayTypes([name], [])).toEqual({ [name]: "image" });
    }
    expect(detectFieldDisplayTypes(["Image_URL"], [])).toEqual({ Image_URL: "image" });
    expect(detectFieldDisplayTypes(["user avatar"], [])).toEqual({ "user avatar": "image" });
  });

  it("classifies link-shaped names before person-shaped ones", () => {
    // "contact_url" contains both groups; the walk is image → link → person,
    // so link wins. A reordering would silently move "email"-adjacent fields.
    expect(detectFieldDisplayTypes(["contact_url"], [])).toEqual({ contact_url: "link" });
  });

  it("treats an explicit created_at / updated_at as an event even though neither word is in EVENT_WORDS", () => {
    expect(detectFieldDisplayTypes(["created_at"], [])).toEqual({ created_at: "event" });
    expect(detectFieldDisplayTypes(["updated_at"], [])).toEqual({ updated_at: "event" });
    // The exact-name guard is case-insensitive only through the `lower`
    // variable, so "CREATED_AT" is still an event but camelCase is not.
    expect(detectFieldDisplayTypes(["CREATED_AT"], [])).toEqual({ CREATED_AT: "event" });
    expect(detectFieldDisplayTypes(["createdAt"], [])).toEqual({ createdAt: "text" });
  });

  it("keeps the pre-extraction defect: hyphenated and spaced `created` spellings classify as text", () => {
    // The backend's own field-display heuristic was found wrong in the same
    // way and fixed by comparing the JOINED segments rather than the raw
    // name (`collections-import/field-display-types.ts`, 5f10104-era
    // checkpoint). The frontend copy still uses the raw `lower ===
    // "created_at"` equality guard, so `created-at` and `created at` reach
    // neither EVENT_WORDS nor the special case and fall through to text.
    // Pinned as current behaviour so the fix lands as its own checkpoint
    // rather than sneaking inside the extraction.
    expect(detectFieldDisplayTypes(["created_at", "created-at", "created at"], [])).toEqual({
      created_at: "event",
      "created-at": "text",
      "created at": "text",
    });
  });

  it("recognises product vocabulary before falling through to numeric sniffing", () => {
    expect(detectFieldDisplayTypes(["price"], [{ price: "12.50" }])).toEqual({ price: "product" });
    expect(detectFieldDisplayTypes(["amount"], [])).toEqual({ amount: "product" });
    // `sku` is the least obvious of the product list and its match is what
    // keeps "sku" out of the numeric fallback.
    expect(detectFieldDisplayTypes(["sku"], [{ sku: "A12345" }])).toEqual({ sku: "product" });
  });

  it("uses numeric keywords even when the sample would be text", () => {
    // A `rating` column holding "4.7★" is still a chart candidate — the
    // keyword arm runs before the sample-numeric sniff.
    expect(detectFieldDisplayTypes(["rating"], [{ rating: "4.7★" }])).toEqual({
      rating: "chart_bar",
    });
  });

  it("falls back to chart_bar only when every sample parses as a number", () => {
    expect(detectFieldDisplayTypes(["v"], [{ v: "1" }, { v: "2" }])).toEqual({ v: "chart_bar" });
    expect(detectFieldDisplayTypes(["v"], [{ v: "1" }, { v: "not a number" }])).toEqual({
      v: "text",
    });
  });

  it("sniffs raster and vector image URLs when the field name carries no keyword", () => {
    // The keyword branch for `href` fires first and lands on `link`, so the
    // extension sniff never runs. Only a non-keyword name reaches it.
    expect(
      detectFieldDisplayTypes(
        ["href"],
        [{ href: "https://example.com/a.png" }, { href: "https://example.com/b.jpg" }],
      ),
    ).toEqual({ href: "link" });
    expect(detectFieldDisplayTypes(["thing"], [{ thing: "https://x.test/pic.jpeg" }])).toEqual({
      thing: "image",
    });
  });

  it("returns text for a plain name with non-numeric, non-URL samples", () => {
    expect(detectFieldDisplayTypes(["note"], [{ note: "hello" }])).toEqual({ note: "text" });
  });

  it("handles an empty fields list without throwing", () => {
    expect(detectFieldDisplayTypes([], [{ a: 1 }])).toEqual({});
  });

  it("skips null/empty samples before deciding numeric or not", () => {
    // A column whose only real value is a number but with a null on the
    // first row must still classify as numeric, because the sample string
    // is `String(null ?? "")` = "" and `.filter(Boolean)` drops it.
    expect(detectFieldDisplayTypes(["n"], [{ n: null }, { n: 5 }])).toEqual({ n: "chart_bar" });
  });
});
