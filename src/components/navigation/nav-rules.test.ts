import { describe, expect, it } from "bun:test";
import { enviriaIconKeyFor, splitEnviriaColumns } from "./nav-rules";

/**
 * Characterization for the sidebar's Enviria layout rules.
 *
 * The Enviria variant renders nav items in two columns; every other
 * variant renders them flat. Getting the split wrong means the ⌘1–⌘4
 * keyboard hints stop matching the rows they label, so the exact
 * midpoint for 4 and 5 items is pinned.
 */

describe("splitEnviriaColumns", () => {
  it("splits four everyday rows as 2 + 2", () => {
    const result = splitEnviriaColumns([1, 2, 3, 4]);
    expect(result.primary).toEqual([1, 2]);
    expect(result.secondary).toEqual([3, 4]);
  });

  it("splits five rows (four + an admin) as 3 + 2, primary carrying the extra", () => {
    // ceil(5/2) = 3, so the ⌘3 hint stays on the primary column's
    // last row. Flipping the ceiling to a floor is the mutation this
    // case catches.
    const result = splitEnviriaColumns([1, 2, 3, 4, 5]);
    expect(result.primary).toEqual([1, 2, 3]);
    expect(result.secondary).toEqual([4, 5]);
  });

  it("splits three rows as 2 + 1", () => {
    const result = splitEnviriaColumns([1, 2, 3]);
    expect(result.primary).toEqual([1, 2]);
    expect(result.secondary).toEqual([3]);
  });

  it("returns two empty columns for an empty list", () => {
    const result = splitEnviriaColumns([] as number[]);
    expect(result.primary).toEqual([]);
    expect(result.secondary).toEqual([]);
  });

  it("handles one row (all in primary, secondary empty)", () => {
    const result = splitEnviriaColumns(["only"]);
    expect(result.primary).toEqual(["only"]);
    expect(result.secondary).toEqual([]);
  });
});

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
