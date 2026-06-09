/**
 * blob-story.test.ts — the entity's choreography, asserted as numbers.
 *
 * This is the point of pulling the story out of the component: the tier
 * resolver, the spline and the canvas fit were only ever verified by scrolling
 * and squinting. They are pure functions, so the defects that actually happen —
 * a tier boundary that jumps, a spline that misses its own waypoints, a CSS
 * fallback that drifts from the measured fit — are caught here instead.
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import {
  BEATS_DESKTOP,
  BEATS_MOBILE,
  BEATS_TABLET,
  blobStoryForWidth,
  DESKTOP_BP,
  ENTITY_BOX_CSS,
  ENTITY_BOX_OFFSET_CSS,
  ENTITY_BUDGET,
  ENTITY_FIT,
  ENTITY_MIN_BOX,
  fitEntityFor,
  MOBILE_BP,
  spline,
  TABLET_BP,
} from "./blob-story";

const KEYS = ["hero", "manifesto", "platform", "use-cases", "cta"];

describe("blobStoryForWidth", () => {
  it("owns the three breakpoints the choreography is authored against", () => {
    // These are numbers in a comment until something pins them: moving one
    // silently re-choreographs the page at exactly the widths a phone or a
    // laptop sits at.
    expect([MOBILE_BP, TABLET_BP, DESKTOP_BP]).toEqual([480, 1024, 1440]);
  });

  it("answers five anchors in reading order at any width", () => {
    for (const width of [320, 375, 480, 760, 1024, 1280, 1440, 2560]) {
      const story = blobStoryForWidth(width);
      expect(story.map((anchor) => anchor.key)).toEqual(KEYS);
      expect(story.every((anchor) => anchor.at === 0.5)).toBe(true);
      for (const { beat } of story) {
        for (const value of [beat.x, beat.y, beat.scale, beat.opacity, beat.immerse]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    }
  });

  it("uses the authored tier verbatim at and below the mobile breakpoint", () => {
    for (const width of [320, 375, MOBILE_BP]) {
      expect(blobStoryForWidth(width).map((a) => a.beat)).toEqual(BEATS_MOBILE);
    }
  });

  it("uses the authored tier verbatim at and above the desktop breakpoint", () => {
    for (const width of [DESKTOP_BP, 1920, 3840]) {
      expect(blobStoryForWidth(width).map((a) => a.beat)).toEqual(BEATS_DESKTOP);
    }
  });

  it("lands exactly on the tablet tier at its own boundary", () => {
    // 1024 is the top of the tablet→desktop band, so the interpolation weight is 0
    expect(blobStoryForWidth(TABLET_BP).map((a) => a.beat)).toEqual(BEATS_TABLET);
  });

  it("interpolates rather than jumps between tiers", () => {
    const mid = blobStoryForWidth((MOBILE_BP + TABLET_BP) / 2);
    for (let i = 0; i < KEYS.length; i += 1) {
      const lo = at(BEATS_MOBILE, i).x;
      const hi = at(BEATS_TABLET, i).x;
      const value = at(mid, i).beat.x;
      expect(value).toBeGreaterThanOrEqual(Math.min(lo, hi));
      expect(value).toBeLessThanOrEqual(Math.max(lo, hi));
    }
  });

  it("keeps the viewport ranges monotone in meaning across the whole range", () => {
    // a wider window never produces a smaller hero scale than a narrower one
    // inside a single band; the CTA is the one beat that grows instead
    expect(at(blobStoryForWidth(600)).beat.scale).toBeLessThanOrEqual(
      at(blobStoryForWidth(900)).beat.scale,
    );
    expect(at(blobStoryForWidth(1100), 4).beat.scale).toBeLessThanOrEqual(
      at(blobStoryForWidth(1300), 4).beat.scale,
    );
  });
});

describe("spline", () => {
  it("passes through its own knots", () => {
    expect(spline(0, 1, 2, 3, 0, 1, 2, 3, 1)).toBeCloseTo(1, 10);
    expect(spline(0, 1, 2, 3, 0, 1, 2, 3, 2)).toBeCloseTo(2, 10);
  });

  it("reproduces a straight line exactly", () => {
    // Catmull-Rom is a cubic that reproduces linear data, which is what keeps a
    // steady scroll from looking like it accelerates mid-segment
    for (const x of [1.1, 1.5, 1.9]) {
      expect(spline(0, 1, 2, 3, 0, 1, 2, 3, x)).toBeCloseTo(x, 10);
    }
  });

  it("does not produce NaN when two knots share a scroll offset", () => {
    // a section that has collapsed to zero height must not produce NaN
    expect(Number.isFinite(spline(1, 1, 1, 1, 5, 5, 5, 5, 5))).toBe(true);
  });
});

describe("fitEntityFor", () => {
  it("scales the box with the smaller viewport axis", () => {
    expect(fitEntityFor(1440, 900).box).toBe(Math.round(900 * ENTITY_FIT));
    expect(fitEntityFor(390, 844).box).toBe(Math.round(390 * ENTITY_FIT));
  });

  it("never draws the entity into a box below the floor", () => {
    expect(fitEntityFor(200, 150).box).toBe(ENTITY_MIN_BOX);
  });

  it("keeps the render buffer inside the budget by dropping the dpr", () => {
    const huge = fitEntityFor(3840, 2160);
    expect(huge.box).toBeGreaterThan(ENTITY_BUDGET); // the box is allowed to grow…
    expect(huge.dpr).toBeLessThan(1); // …and the bitmap pays for it
    expect(huge.dpr * huge.box).toBeLessThanOrEqual(ENTITY_BUDGET + 1e-9);
    expect(huge.dpr).toBeGreaterThanOrEqual(0.5);
  });

  it("renders at full density on an ordinary screen", () => {
    expect(fitEntityFor(1440, 900).dpr).toBe(1);
  });
});

describe("the first-paint CSS", () => {
  it("states the same numbers the measurement uses", () => {
    expect(ENTITY_BOX_CSS).toBe(`min(${Math.round(ENTITY_FIT * 100)}vmin, ${ENTITY_BUDGET}px)`);
    expect(ENTITY_BOX_OFFSET_CSS).toBe(`calc(${ENTITY_BOX_CSS} / -2)`);
  });
});
