/**
 * count-up.test.ts — the dashboard's animated numbers.
 *
 * Two places on the data page count up to a number the page already holds: the
 * tiles (how many sources, how many objects) and the collection card's badge
 * (how many records the collection has). Both use a framer-motion spring that
 * has to be retargeted whenever the number changes.
 *
 * The failure mode is the same in both, and it is silent: an animation that
 * only ever runs once spends itself on the value the component was born with.
 * The count arrives after the first render — the dashboard computes it from the
 * list — so the real number arrives with nothing left to animate it, and the
 * tile stays at 0 until the reader presses Refresh, which was the only thing
 * that restarted the count. A latch that remembers "I already animated" is
 * exactly what must not survive here.
 *
 * There is no DOM in the runner and the count lives in an animation frame, so
 * this reads the sources (comments stripped) the way user-profile.test.ts does.
 */

import { describe, expect, it } from "bun:test";
import { readSource, withoutComments } from "../../../../tests/support/source-scan";

const tile = withoutComments(readSource("src/features/explorer/components/data-kpi.tsx"));
const card = withoutComments(
  readSource("src/features/explorer/components/data-dashboard-button.tsx"),
);

describe("the dashboard's count-up", () => {
  it("aims the tile's spring at the number that is true now", () => {
    expect(tile).toContain("springValue.set(loading ? 0 : value)");
    expect(tile).toContain("[loading, value, springValue]");
  });

  it("aims the card's badge at the count that is true now", () => {
    expect(card).toContain("springValue.set(unprocessed ? 0 : collection.total)");
    expect(card).toContain("[collection.total, springValue, unprocessed]");
  });

  it("keeps no latch that would spend the animation on the first count", () => {
    expect(tile).not.toContain("hasAnimated");
    expect(card).not.toContain("hasAnimated");
  });
});
