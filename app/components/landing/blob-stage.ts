/**
 * What the drive loop writes, as values rather than DOM calls.
 *
 * Two properties carry the whole "one 3D body under the page" effect: a
 * translate3d/scale transform on the entity layer, and a screen-blend veil
 * whose opacity is the current immerse value. Keeping the arithmetic here means
 * the per-frame unit is testable without a browser.
 */
import type { BlobBeat } from "./blob-story";

/** z-60 veil ceiling — above platform/CTA (z-50) and the nav (z-55). */
export const VEIL_MAX_OPACITY = 0.55;

/** translate3d in viewport units, uniform scale — never a single axis. */
export function beatTransform(beat: BlobBeat): string {
  return `translate3d(${beat.x}vw, ${beat.y}vh, 0) scale(${beat.scale})`;
}

/** The "you are inside it" wash, proportional to immerse. */
export function veilOpacity(beat: BlobBeat): number {
  return beat.immerse * VEIL_MAX_OPACITY;
}
