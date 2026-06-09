/**
 * Where each beat lands in scroll pixels — the measurement, without the DOM.
 *
 * Three rules decide the choreography, and all three were argued for in a
 * comment inside the component:
 *
 *  1. a beat's geometric stop is where `at` of its section is centred;
 *  2. the stops are blended toward an even distribution across the scrollable
 *     range (SPREAD), because section heights clump the opening act;
 *  3. the first and last stops are pinned to the two ends of that range, or the
 *     spline never reaches the CTA.
 *
 * The beat objects are shared by reference with the caller: a resize swaps the
 * responsive tier in place with `retargetStops`, and the drive loop picks the
 * new values up without re-measuring.
 */
import { SPREAD, type BlobAnchor, type BlobBeat, lerp } from "./blob-story";

export type StoryStop = { key: string; beat: BlobBeat; stop: number };

/** A section's position in the scroller's content, in px. */
export interface AnchorRect {
  top: number;
  height: number;
}

export interface StopsInput {
  anchors: ReadonlyMap<string, AnchorRect>;
  story: readonly BlobAnchor[];
  viewportHeight: number;
  docHeight: number;
}

export function buildBlobStops({
  anchors,
  story,
  viewportHeight,
  docHeight,
}: StopsInput): StoryStop[] {
  const maxScroll = Math.max(1, docHeight - viewportHeight);
  const stops: StoryStop[] = [];

  for (const { key, at, beat } of story) {
    const rect = anchors.get(key);
    if (!rect) continue;
    stops.push({
      key,
      beat,
      stop: Math.max(0, rect.top + rect.height * at - viewportHeight / 2),
    });
  }

  stops.sort((a, b) => a.stop - b.stop);

  const span = stops.length - 1 || 1;
  stops.forEach((entry, k) => {
    const geo = Math.min(maxScroll, Math.max(0, entry.stop));
    entry.stop = lerp(geo, (k / span) * maxScroll, SPREAD);
  });

  // Pin the ends to the scroll range. No anchors mounted is a real state (a
  // section that has not rendered yet), so this stays a guard, not a throw.
  const firstStop = stops[0];
  const finalStop = stops[stops.length - 1];
  if (firstStop !== undefined && finalStop !== undefined) {
    firstStop.stop = 0;
    finalStop.stop = maxScroll;
  }

  return stops;
}

/**
 * Swap in the beats of the tier the new viewport falls into, leaving the scroll
 * stops alone. Called on every resize event before the debounced re-measure, so
 * the entity starts moving to the new tier's positions immediately.
 */
export function retargetStops(stops: StoryStop[], story: readonly BlobAnchor[]): void {
  const beatByKey = new Map(story.map((s) => [s.key, s.beat]));
  for (const stop of stops) {
    const next = beatByKey.get(stop.key);
    if (next) stop.beat = next;
  }
}
