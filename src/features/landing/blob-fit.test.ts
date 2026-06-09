/**
 * blob-fit.test.ts — the fitted canvas box, asserted as numbers and strings.
 *
 * The fit effect writes four style properties and decides whether React needs
 * to re-render for the dpr prop. Both halves lived inline in the component,
 * where the only way to check them was to resize a window and look.
 */

import { describe, expect, it } from "bun:test";
import { fitChanged, stageStyle } from "./blob-fit";

describe("fitChanged", () => {
  it("accepts a first fit", () => {
    expect(fitChanged(null, { box: 1680, dpr: 1 })).toBe(true);
  });

  it("ignores a change the eye cannot see", () => {
    // A 1px box and a 0.005 dpr are below the commit threshold; re-rendering
    // for them would put the canvas and its transform out of the same paint.
    expect(fitChanged({ box: 1680, dpr: 0.8 }, { box: 1681, dpr: 0.805 })).toBe(false);
  });

  it("commits at the thresholds", () => {
    expect(fitChanged({ box: 1680, dpr: 0.8 }, { box: 1682, dpr: 0.8 })).toBe(true);
    expect(fitChanged({ box: 1680, dpr: 0.8 }, { box: 1680, dpr: 0.82 })).toBe(true);
  });
});

describe("stageStyle", () => {
  it("centres the box on the stage anchor", () => {
    expect(stageStyle({ box: 1680, dpr: 1 })).toEqual({
      width: "1680px",
      height: "1680px",
      marginLeft: "-840px",
      marginTop: "-840px",
    });
  });

  it("handles an odd box without rounding", () => {
    expect(stageStyle({ box: 981, dpr: 1 }).marginLeft).toBe("-490.5px");
  });
});
