/**
 * blob-lerp.test.ts — the inertial step and the idle stop.
 *
 * The loop's two performance rules are both in this arithmetic: a value that
 * is close enough snaps exactly (no denormal floats churning style writes) and
 * a frame with no movement reports `moved: false` (so the rAF chain ends and
 * the page costs nothing between scrolls).
 */

import { describe, expect, it } from "bun:test";
import type { BlobBeat } from "./blob-story";
import { DRIVE_EPSILON, DRIVE_LERP_FACTOR, advanceBeat } from "./blob-lerp";

const beat = (over: Partial<BlobBeat> = {}): BlobBeat => ({
  x: 0,
  y: 0,
  scale: 1,
  opacity: 0.7,
  immerse: 0,
  ...over,
});

describe("advanceBeat", () => {
  it("moves each channel a fraction of the way toward its target", () => {
    const { beat: next, moved } = advanceBeat(beat(), beat({ x: 100 }), 0.25, 0.001);
    expect(moved).toBe(true);
    expect(next.x).toBe(25);
    expect(next.scale).toBe(1);
  });

  it("snaps a channel that is already within epsilon and reports no movement", () => {
    const cur = beat({ x: 99.9995 });
    const { beat: next, moved } = advanceBeat(cur, beat({ x: 100 }), 0.25, 0.001);
    expect(moved).toBe(false);
    expect(next.x).toBe(100);
  });

  it("does not mutate the beat it was given", () => {
    const cur = beat();
    advanceBeat(cur, beat({ x: 100 }), 0.5, 0.001);
    expect(cur.x).toBe(0);
  });

  it("converges to the exact target, with no residual float", () => {
    const target = beat({ x: 37.5, y: -12.25, scale: 1.1, opacity: 0.42, immerse: 0.9 });
    let cur = beat();
    let steps = 0;
    let moved = true;
    while (moved && steps < 1000) {
      ({ beat: cur, moved } = advanceBeat(cur, target, DRIVE_LERP_FACTOR, DRIVE_EPSILON));
      steps++;
    }
    expect(moved).toBe(false);
    expect(cur).toEqual(target);
    expect(steps).toBeLessThan(400);
  });
});
