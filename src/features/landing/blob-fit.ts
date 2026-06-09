/**
 * The fitted canvas box: whether a new measurement is worth a re-render, and
 * the four style strings that position the box on its stage anchor.
 *
 * The effect in blob-entity.tsx used to inline both, which meant the commit
 * threshold (2px / 0.01 dpr) was a number nobody could test.
 */
import type { EntityFit } from "./blob-story";

/**
 * Is `next` different enough from `prev` to commit? Below the thresholds the
 * change is invisible, and re-rendering for it would update the box a frame
 * after the transform that uses it — the crop the direct DOM write avoids.
 */
export function fitChanged(prev: EntityFit | null, next: EntityFit): boolean {
  if (!prev) return true;
  return !(Math.abs(prev.box - next.box) < 2 && Math.abs(prev.dpr - next.dpr) < 0.01);
}

/** The box, centred on the stage anchor by negative half-size margins. */
export function stageStyle(fit: EntityFit): {
  width: string;
  height: string;
  marginLeft: string;
  marginTop: string;
} {
  const box = `${fit.box}px`;
  const offset = `${-fit.box / 2}px`;
  return { width: box, height: box, marginLeft: offset, marginTop: offset };
}
