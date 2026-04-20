/**
 * The typewriter's arithmetic, with no React in it.
 *
 * `typedSegments` exists because the answer is laid out as three styled parts
 * (lead, accented highlight, tail) and a single character counter has to be cut
 * across them without the caret jumping a style boundary. Keeping the rule here
 * means it can be tested at every count instead of only observed in a browser.
 */

/**
 * Characters per second. Comfortable reading is roughly four words a second,
 * and a reply you cannot skim until it is finished is a reply you skip — so the
 * answer is paced to be read while it lands. The question is only ever scanned,
 * so it is allowed to snap in.
 */
export const QUESTION_CPS = 40;
export const ANSWER_CPS = 27;

/**
 * Continuous typing across styled segments, so the answer keeps its accented
 * money phrase without the caret ever hopping a style boundary.
 */
export function typedSegments(count: number, parts: string[]): string[] {
  const out: string[] = [];
  let left = count;
  for (const part of parts) {
    out.push(part.slice(0, Math.max(0, left)));
    left -= part.length;
  }
  return out;
}
