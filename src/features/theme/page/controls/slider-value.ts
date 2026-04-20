/**
 * The rule behind the editable number beside a slider.
 *
 * Typing into a range's readout is the only way to set an exact value, and it is
 * also the only place a tenant can type something the theme cannot hold: text, an
 * empty field, a number past either end. The component used to decide that
 * inline, which made "what happens if I type 500" a browser question — it is one
 * function now, and the answer is `null` (leave the value alone) or the clamped
 * number.
 */

/**
 * Parse a typed value and hold it inside `[min, max]`.
 *
 * Returns `null` for input that is not a number, so the caller can keep the
 * previous value instead of writing NaN into the theme. `parseFloat` semantics
 * apply: trailing units are ignored, so "12px" commits 12.
 */
export function commitSliderValue(raw: string, min: number, max: number): number | null {
  const parsed = parseFloat(raw);
  if (Number.isNaN(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}
