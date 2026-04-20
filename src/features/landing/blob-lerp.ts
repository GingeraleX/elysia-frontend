/**
 * The inertial step and its idle stop.
 *
 * The loop lerps each channel toward the sampled target instead of assigning
 * it, so the entity decelerates into a beat rather than snapping. A channel
 * already within EPSILON is set exactly to the target — otherwise the loop
 * chases denormal floats forever — and a frame where nothing moved reports
 * `moved: false`, which is what ends the rAF chain and leaves the page at zero
 * cost between scrolls.
 */
import type { BlobBeat } from "./blob-story";

/** Small enough to feel like a lag, large enough not to crawl. */
export const DRIVE_LERP_FACTOR = 0.12;

/** Below this delta a channel is "there" — snap it, skip the DOM write. */
export const DRIVE_EPSILON = 0.001;

const CHANNELS = ["x", "y", "scale", "opacity", "immerse"] as const;

/** One frame: the next beat, and whether anything actually moved. */
export function advanceBeat(
  cur: BlobBeat,
  target: BlobBeat,
  factor: number,
  epsilon: number,
): { beat: BlobBeat; moved: boolean } {
  const beat = { ...cur };
  let moved = false;

  for (const channel of CHANNELS) {
    const delta = target[channel] - beat[channel];
    if (Math.abs(delta) < epsilon) {
      beat[channel] = target[channel];
    } else {
      beat[channel] += delta * factor;
      moved = true;
    }
  }

  return { beat, moved };
}
