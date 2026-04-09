/**
 * blob-stage.test.ts — what the drive loop writes to the DOM, as strings.
 *
 * The loop's purpose is a transform and one opacity; the arithmetic was inline
 * and could only be checked by scrolling. Kept as functions, the unit that
 * changes on every frame is the unit under test.
 */

import { describe, expect, it } from "bun:test";
import { VEIL_MAX_OPACITY, beatTransform, veilOpacity } from "./blob-stage";

const beat = (
  over: Partial<{ x: number; y: number; scale: number; opacity: number; immerse: number }>,
) => ({
  x: 0,
  y: 0,
  scale: 1,
  opacity: 0.7,
  immerse: 0,
  ...over,
});

describe("beatTransform", () => {
  it("translates in viewport units and scales uniformly", () => {
    expect(beatTransform(beat({ x: 12.5, y: -3, scale: 1.1 }))).toBe(
      "translate3d(12.5vw, -3vh, 0) scale(1.1)",
    );
  });

  it("keeps fractional positions verbatim", () => {
    expect(beatTransform(beat({ x: 0.30000000000000004, y: 0 }))).toBe(
      "translate3d(0.30000000000000004vw, 0vh, 0) scale(1)",
    );
  });
});

describe("veilOpacity", () => {
  it("scales immerse into the veil's ceiling", () => {
    expect(VEIL_MAX_OPACITY).toBe(0.55);
    expect(veilOpacity(beat({ immerse: 0 }))).toBe(0);
    expect(veilOpacity(beat({ immerse: 0.4 }))).toBeCloseTo(0.22, 10);
    expect(veilOpacity(beat({ immerse: 1 }))).toBeCloseTo(0.55, 10);
  });
});
