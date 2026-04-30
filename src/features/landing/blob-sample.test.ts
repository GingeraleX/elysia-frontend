/**
 * blob-sample.test.ts — the curve the blob actually follows between waypoints.
 *
 * `sampleStory` was a closure over a ref, so the spline, the neighbour clamp
 * and the 0..1 guards could only be observed by scrolling a real page. Here
 * they are a function of (stops, position).
 */

import { describe, expect, it } from "bun:test";
import { at } from "@/lib/narrow";
import type { BlobBeat } from "./blob-story";
import { sampleStops } from "./blob-sample";
import type { StoryStop } from "./blob-stops";

const beat = (over: Partial<BlobBeat>): BlobBeat => ({
  x: 0,
  y: 0,
  scale: 1,
  opacity: 1,
  immerse: 0,
  ...over,
});

const stops = (beats: BlobBeat[], offsets = [0, 100, 200, 300]): StoryStop[] =>
  beats.map((b, i) => ({ key: `k${i}`, beat: b, stop: at(offsets, i, "stop offset") }));

const FALLBACK = beat({ x: -1, y: -1 });

describe("sampleStops", () => {
  it("falls back to the opening beat before anything is measured", () => {
    expect(sampleStops([], 0, FALLBACK)).toBe(FALLBACK);
    expect(sampleStops([], 1234, FALLBACK)).toBe(FALLBACK);
  });

  it("returns the first beat at or above the first stop", () => {
    const s = stops([beat({ x: 5 }), beat({ x: 50 }), beat({ x: 0 })]);
    expect(sampleStops(s, 0, FALLBACK).x).toBe(5);
    expect(sampleStops(s, -40, FALLBACK).x).toBe(5);
  });

  it("returns the last beat at or below the last stop", () => {
    const s = stops([beat({ x: 5 }), beat({ x: 50 }), beat({ x: -7 })]);
    expect(sampleStops(s, 200, FALLBACK).x).toBe(-7);
    expect(sampleStops(s, 99_999, FALLBACK).x).toBe(-7);
  });

  it("passes through its own waypoints", () => {
    const s = stops([beat({ x: 0 }), beat({ x: 42 }), beat({ x: 0 })]);
    expect(sampleStops(s, 100, FALLBACK).x).toBeCloseTo(42, 6);
  });

  it("interpolates continuously between two waypoints", () => {
    const s = stops([beat({ x: 0 }), beat({ x: 100 }), beat({ x: 0 }), beat({ x: 0 })]);
    const mid = sampleStops(s, 50, FALLBACK).x;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(100);
  });

  it("clamps the curve to the two beats it is travelling between", () => {
    // A Catmull–Rom segment can overshoot its endpoints; the component clamps
    // to the neighbouring pair so the blob never swings past the section it is
    // moving toward.
    const s = stops([beat({ x: 0 }), beat({ x: 10 }), beat({ x: 0 }), beat({ x: 0 })]);
    for (let pos = 0; pos <= 300; pos += 5) {
      const { x } = sampleStops(s, pos, FALLBACK);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(10);
    }
  });

  it("clamps the interpolated opacity and immerse into 0..1", () => {
    const s = stops([
      beat({ opacity: 0.2, immerse: 0.1 }),
      beat({ opacity: 0.9, immerse: 0.8 }),
      beat({ opacity: 0.5, immerse: 0.5 }),
    ]);
    // Between two stops the cubic can overshoot; the authored beats cannot.
    for (let pos = 1; pos < 200; pos += 5) {
      const sampled = sampleStops(s, pos, FALLBACK);
      expect(sampled.opacity).toBeGreaterThanOrEqual(0);
      expect(sampled.opacity).toBeLessThanOrEqual(1);
      expect(sampled.immerse).toBeGreaterThanOrEqual(0);
      expect(sampled.immerse).toBeLessThanOrEqual(1);
    }
  });

  it("returns an endpoint beat exactly as authored", () => {
    // The ends are not interpolated, so an out-of-range authored value is not
    // repaired here — the story is the source of truth, and blob-story.test.ts
    // pins the authored values.
    const s = stops([beat({ opacity: 1.4, immerse: -0.3 }), beat({ opacity: 0.5 })]);
    expect(sampleStops(s, 0, FALLBACK).opacity).toBe(1.4);
    expect(sampleStops(s, 0, FALLBACK).immerse).toBe(-0.3);
  });

  it("scales and y are not clamped to the neighbour pair", () => {
    // Only position is clamped; scale rides the curve so the swell stays smooth.
    const s = stops([beat({ scale: 1 }), beat({ scale: 2 }), beat({ scale: 1 })]);
    expect(sampleStops(s, 50, FALLBACK).scale).toBeGreaterThan(1);
  });
});
