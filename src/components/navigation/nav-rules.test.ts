import { describe, expect, it } from "bun:test";
import { enviriaIconKeyFor } from "./nav-rules";

/**
 * Characterization for the sidebar's Enviria icon rule.
 *
 * The icon map is keyed by a row's canonical page id, so a row with aliases
 * still resolves to the same icon. Getting the key wrong means the row falls
 * back to its own icon and the two presets draw different glyphs for the same
 * page.
 */

describe("enviriaIconKeyFor", () => {
  it("uses the first mode of a row as the map key", () => {
    expect(enviriaIconKeyFor({ mode: ["data", "collection", "import"] })).toBe("data");
  });

  it("returns an empty string for a row with no modes", () => {
    // The sidebar renders the item's own ReactNode icon in that case
    // rather than trying to look up `""`.
    expect(enviriaIconKeyFor({ mode: [] })).toBe("");
  });
});
