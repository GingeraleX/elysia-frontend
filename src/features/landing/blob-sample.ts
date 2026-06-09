/**
 * The curve between two waypoints, sampled at a scroll offset.
 *
 * A Catmull–Rom through every stop, so the entity carries one continuous
 * velocity across the page instead of darting between poses. Position is
 * clamped to the two beats it is travelling between — a cubic can overshoot its
 * endpoints, and an entity that swings past the section it is heading for reads
 * as a bug. Opacity and immerse are clamped to 0..1 for the same reason.
 */
import { at } from "@/lib/narrow";
import { spline, type BlobBeat } from "./blob-story";
import type { StoryStop } from "./blob-stops";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * `fallback` is the opening beat of the tier, used only before the first
 * measurement has landed (or on a page where no anchor mounted at all).
 */
export function sampleStops(
  stops: readonly StoryStop[],
  pos: number,
  fallback: BlobBeat,
): BlobBeat {
  const last = stops.length - 1;
  if (last < 0) return fallback;
  const first = at(stops, 0, "first stop");
  const finalStop = at(stops, last, "last stop");
  if (pos <= first.stop) return first.beat;
  if (pos >= finalStop.stop) return finalStop.beat;

  let i = 0;
  while (i < last - 1 && pos > at(stops, i + 1, "next stop").stop) i++;

  // The clamp keeps every knot inside the array, so a miss here is a bug in the
  // walk above rather than a short list.
  const knot = (j: number): StoryStop => at(stops, Math.max(0, Math.min(last, j)), "spline knot");
  const k0 = knot(i - 1);
  const k1 = knot(i);
  const k2 = knot(i + 1);
  const k3 = knot(i + 2);
  const along = (get: (b: BlobBeat) => number) =>
    spline(
      get(k0.beat),
      get(k1.beat),
      get(k2.beat),
      get(k3.beat),
      k0.stop,
      k1.stop,
      k2.stop,
      k3.stop,
      pos,
    );

  const rawX = along((b) => b.x);
  const rawY = along((b) => b.y);
  const xMin = Math.min(k1.beat.x, k2.beat.x);
  const xMax = Math.max(k1.beat.x, k2.beat.x);
  const yMin = Math.min(k1.beat.y, k2.beat.y);
  const yMax = Math.max(k1.beat.y, k2.beat.y);

  return {
    x: Math.min(xMax, Math.max(xMin, rawX)),
    y: Math.min(yMax, Math.max(yMin, rawY)),
    scale: along((b) => b.scale),
    opacity: clamp01(along((b) => b.opacity)),
    immerse: clamp01(along((b) => b.immerse)),
  };
}
