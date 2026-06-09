/**
 * Chat-page rules that do not depend on React.
 *
 * The composer's disabled condition and the two blob-strength
 * accumulators are pure arithmetic over their inputs. Extracting
 * them means the "empty message cannot be sent" contract is pinned
 * by a unit test rather than inferred from a rendering.
 */

/**
 * Whether the composer accepts a send.
 *
 * Two conditions block a message: an empty (or whitespace-only)
 * query, and an in-flight turn (`currentStatus !== ""`). The second
 * arm is what stops a user from firing a follow-up while the model
 * is streaming — the socket serialises turns, so a second send
 * would be dropped by the transport anyway, and silently losing an
 * input is worse than a disabled button.
 */
export function canSendQuery(query: string, currentStatus: string): boolean {
  return query.trim() !== "" && currentStatus === "";
}

/**
 * Blob displacement strength, incremented by `value` and clamped
 * against the upper bound.
 *
 * The clamp exists so repeated wheel clicks over a large scroll do
 * not saturate the visual — 0.1 is the ceiling that looks right on
 * the sidebar's mini blob.
 */
export const MAX_DISPLACEMENT = 0.1;
export const MAX_DISTORTION = 0.3;

export function nextDisplacement(
  current: number,
  delta: number,
  max: number = MAX_DISPLACEMENT,
): number {
  return Math.min(current + delta, max);
}

export function nextDistortion(
  current: number,
  delta: number,
  max: number = MAX_DISTORTION,
): number {
  return Math.min(current + delta, max);
}
