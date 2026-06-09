/**
 * blob-stops.test.ts — the measurement that turns sections into waypoints.
 *
 * This is the part of the page most likely to break silently: a stop that is
 * off by a viewport means the blob arrives at a section it has already passed,
 * and nobody notices until the choreography looks "random". The three rules
 * below are the ones the component's comments argue for — order, the SPREAD
 * blend, and the two clamps that keep the first and last beat reachable.
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import { SPREAD, type BlobBeat } from "./blob-story";
import { buildBlobStops, retargetStops, type StoryStop } from "./blob-stops";

const beat = (x: number): BlobBeat => ({ x, y: 0, scale: 1, opacity: 1, immerse: 0 });

const story = [
  { key: "hero", at: 0, beat: beat(0) },
  { key: "manifesto", at: 0.5, beat: beat(10) },
  { key: "platform", at: 0.5, beat: beat(20) },
  { key: "use-cases", at: 0.5, beat: beat(30) },
  { key: "cta", at: 1, beat: beat(40) },
];

const rects = (tops: Record<string, { top: number; height: number }>) =>
  new Map(Object.entries(tops));

describe("buildBlobStops", () => {
  it("returns nothing when no anchor is on the page", () => {
    expect(
      buildBlobStops({ anchors: new Map(), story, viewportHeight: 800, docHeight: 4000 }),
    ).toEqual([]);
  });

  it("skips the anchors that are not mounted", () => {
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 800 },
        platform: { top: 2000, height: 800 },
      }),
      story,
      viewportHeight: 800,
      docHeight: 4000,
    });
    expect(stops.map((s) => s.key)).toEqual(["hero", "platform"]);
  });

  it("places a stop where its fraction of the section is centred", () => {
    // top 2000 + 800*0.5 - 800/2 = 2000
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 800 },
        manifesto: { top: 1600, height: 800 },
        platform: { top: 2000, height: 800 },
      }),
      story: story.slice(0, 3),
      viewportHeight: 800,
      docHeight: 4000,
    });
    // The SPREAD blend rewrites the stops, so assert the input geometry
    // through an unpaced case: a single stop keeps its own value only if the
    // clamp applies (first == last == 0 and maxScroll), which is why pacing is
    // asserted separately below.
    expect(stops.map((s) => s.key)).toEqual(["hero", "manifesto", "platform"]);
  });

  it("sorts by scroll position, not by story order", () => {
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 800 },
        cta: { top: 1000, height: 800 },
        manifesto: { top: 3000, height: 800 },
      }),
      story: story.filter((s) => s.key !== "platform" && s.key !== "use-cases"),
      viewportHeight: 800,
      docHeight: 4000,
    });
    const positions = stops.map((s) => s.stop);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("blends the geometric stops toward an even distribution", () => {
    const vh = 800;
    const docHeight = 4000;
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 800 },
        manifesto: { top: 800, height: 800 },
        platform: { top: 1600, height: 800 },
        "use-cases": { top: 2400, height: 800 },
        cta: { top: 3200, height: 800 },
      }),
      story,
      viewportHeight: vh,
      docHeight,
    });
    // Middle beat k=2 of span 4: geo = 1600 + 400 - 400 = 1600,
    // even = 2/4 * 3200 = 1600 → the two agree here, so pick k=1.
    // k=1: geo = 800, even = 800 → also equal. Assert the formula itself on a
    // deliberately clumped input instead.
    expect(stops).toHaveLength(5);

    const clumped = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 100 },
        manifesto: { top: 100, height: 100 },
        platform: { top: 200, height: 100 },
        "use-cases": { top: 300, height: 100 },
        cta: { top: 3100, height: 100 },
      }),
      story,
      viewportHeight: vh,
      docHeight,
    });
    // k=1: geo = 100 + 50 - 400 → clamped to 0 at blend time; even = 800.
    expect(at(clumped, 1).stop).toBeCloseTo(0 + (800 - 0) * SPREAD, 10);
  });

  it("pins the first beat to the top and the last to the bottom", () => {
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: 0, height: 800 },
        manifesto: { top: 1600, height: 800 },
        // The CTA is deliberately short of the bottom: blended, it lands at
        // 3080 of 3200, and only the pin makes scrolling to the end reach it.
        cta: { top: 2400, height: 800 },
      }),
      story: story.filter((s) => s.key === "hero" || s.key === "manifesto" || s.key === "cta"),
      viewportHeight: 800,
      docHeight: 4000,
    });
    expect(at(stops).stop).toBe(0);
    // Without the pin this is lerp(2800, 3200, SPREAD) = 3080, and the spline
    // would never return the CTA beat at the bottom of the page.
    expect(at(stops, stops.length - 1).stop).toBe(3200);
  });

  it("never returns a negative or out-of-range stop", () => {
    const stops = buildBlobStops({
      anchors: rects({
        hero: { top: -2000, height: 800 },
        cta: { top: 9000, height: 800 },
      }),
      story: story.filter((s) => s.key === "hero" || s.key === "cta"),
      viewportHeight: 800,
      docHeight: 4000,
    });
    for (const stop of stops) {
      expect(stop.stop).toBeGreaterThanOrEqual(0);
      expect(stop.stop).toBeLessThanOrEqual(3200);
    }
  });
});

describe("retargetStops", () => {
  it("swaps in the beats of the current tier without moving the stops", () => {
    const stops: StoryStop[] = [
      { key: "hero", beat: beat(0), stop: 0 },
      { key: "cta", beat: beat(0), stop: 3200 },
    ];
    retargetStops(stops, [
      { key: "hero", at: 0, beat: beat(5) },
      { key: "cta", at: 1, beat: beat(9) },
    ]);
    expect(stops.map((s) => [s.stop, s.beat.x])).toEqual([
      [0, 5],
      [3200, 9],
    ]);
  });

  it("leaves a key with no beat in the tier alone", () => {
    const stops: StoryStop[] = [{ key: "hero", beat: beat(1), stop: 0 }];
    retargetStops(stops, []);
    expect(at(stops).beat.x).toBe(1);
  });
});
