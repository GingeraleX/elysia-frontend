/**
 * section-rail.ts — which of the stacked panels the reader is looking at.
 *
 * The rail is pinned above the scroll container, so the panel sitting at the
 * container's top edge is the one being read. The arithmetic lives here, apart
 * from the DOM, because the two cases worth pinning are arithmetic: a panel
 * taller than the viewport has to stay current for the whole of its scroll, and
 * the last panel has to become current at the end of the scroll even when it is
 * too short to ever reach the top edge.
 */

/** How far below the container's top edge a panel's top may sit and still count. */
export const RAIL_PROBE_PX = 32;

/**
 * The gap jumpTo leaves above the panel it scrolls to. It has to stay under the
 * probe, or clicking a chip would light up the panel before it.
 */
export const JUMP_HEADROOM_PX = 8;

/** Slack for the end of a scroll, which stops a pixel or two short of the end. */
const END_SLACK_PX = 2;

/**
 * The index of the current panel, or -1 when there are none.
 *
 * `tops` are the panels' offsets into the scroll content, in stacked order; a
 * panel that is not on the page reports POSITIVE_INFINITY and is skipped.
 * `distanceFromEnd` is what is left to scroll, which is negative when the whole
 * stack fits without scrolling at all.
 */
export function activeSectionIndex(
  tops: readonly number[],
  scrollTop: number,
  distanceFromEnd: number,
): number {
  if (tops.length === 0) return -1;
  // Only a scroll that has actually moved can have reached its end: with no
  // scrolling at all the distance is negative, and reading that as "at the end"
  // would light the last chip over a page nobody has moved.
  if (scrollTop > 0 && distanceFromEnd <= END_SLACK_PX) return tops.length - 1;

  let active = 0;
  for (const [index, top] of tops.entries()) {
    if (top <= scrollTop + RAIL_PROBE_PX) active = index;
  }
  return active;
}
