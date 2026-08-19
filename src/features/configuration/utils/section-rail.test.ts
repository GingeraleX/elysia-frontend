/**
 * section-rail.test.ts — which stacked panel the rail calls the current one.
 *
 * The rail is pinned above the scroll container, so the panel sitting at the
 * container's top edge is the one being read. Two cases are easy to get wrong
 * and impossible to see in a screenshot: a panel taller than the viewport must
 * stay current for the whole of its scroll, and the last panel must become
 * current at the end of the scroll even when it is too short to ever reach the
 * top edge. Both are arithmetic, so they are pinned here rather than in a
 * browser.
 */

import { describe, expect, it } from "bun:test";
import { activeSectionIndex, JUMP_HEADROOM_PX, RAIL_PROBE_PX } from "./section-rail";

/** Six panels, each taller than a viewport, as offsets into the scroll content. */
const TOPS = [0, 900, 1500, 2400, 3300, 4200];

describe("activeSectionIndex", () => {
  it("starts on the first panel", () => {
    expect(activeSectionIndex(TOPS, 0, 4500)).toBe(0);
  });

  it("keeps a panel current for the whole of its scroll", () => {
    // Halfway through the second panel: its top is far above the edge, and the
    // third has not arrived. A naive "nearest top" would jump ahead here.
    expect(activeSectionIndex(TOPS, 1200, 3600)).toBe(1);
    expect(activeSectionIndex(TOPS, 1400, 3400)).toBe(1);
  });

  it("moves on once the next panel reaches the probe line", () => {
    expect(activeSectionIndex(TOPS, 1500 - RAIL_PROBE_PX, 3300)).toBe(2);
    expect(activeSectionIndex(TOPS, 1500 - RAIL_PROBE_PX - 1, 3300)).toBe(1);
  });

  it("ends on the last panel even when it is too short to reach the top", () => {
    // The presets panel is the shortest thing on the page: the scroll runs out
    // long before its top could reach the edge.
    expect(activeSectionIndex([0, 900, 1500, 2400, 3300, 3400], 3000, 0)).toBe(5);
    expect(activeSectionIndex([0, 900, 1500, 2400, 3300, 3400], 2000, 1000)).toBe(2);
  });

  it("stays on the first panel when everything fits without scrolling", () => {
    // No scrolling means no scroll position to interpret: distance from the end
    // is negative, and reading that as "at the end" would light the last chip.
    expect(activeSectionIndex([0, 100, 200], 0, -400)).toBe(0);
  });

  it("ignores a panel that is not on the page", () => {
    // A section that failed to mount reports no offset; it must not become the
    // current one, nor shift the ones after it.
    const tops = [0, Number.POSITIVE_INFINITY, 900];
    expect(activeSectionIndex(tops, 500, 2000)).toBe(0);
    expect(activeSectionIndex(tops, 900, 1600)).toBe(2);
  });

  it("reports nothing when there is nothing to report", () => {
    expect(activeSectionIndex([], 0, 0)).toBe(-1);
  });

  it("leaves the jumped-to panel under the probe line", () => {
    // jumpTo lands a panel this far below the edge. If the headroom ever grew
    // past the probe, clicking a chip would highlight its neighbour instead.
    expect(JUMP_HEADROOM_PX).toBeLessThan(RAIL_PROBE_PX);
    expect(activeSectionIndex(TOPS, 1500 - JUMP_HEADROOM_PX, 3300)).toBe(2);
  });
});
