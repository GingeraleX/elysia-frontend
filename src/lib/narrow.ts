/**
 * Narrowing helpers for reads the type system cannot prove.
 *
 * `noUncheckedIndexedAccess` makes `rows[0]` and `map[key]` carry `undefined`,
 * which is the truth about the runtime: a collection can be shorter than the
 * index, and a record can lack the key. Most call sites answer that question
 * with a real default (`?? ""`, an early return, an empty state). The helpers
 * here are for the other kind: places where the value is present by
 * construction — a clamped index, a literal pair, a lookup the caller just
 * built — and a missing value therefore means the surrounding code is wrong.
 *
 * Throwing there is deliberate. The alternative is `undefined` continuing into
 * a render or a geometry buffer and producing a blank panel or a NaN vertex
 * three frames later, with nothing naming what was missing. These are not
 * casts: the check is a real runtime check and the type loses only `undefined`.
 */

/** The element at `index` (default 0), or a thrown error naming `what`. */
export function at<T>(list: readonly T[], index = 0, what = "element"): T {
  const value = list[index];
  if (value === undefined) {
    throw new Error(`expected ${what} at index ${index}, but the list has ${list.length}`);
  }
  return value;
}

/** The value for `key`, or a thrown error naming `what`. */
export function entry<T>(map: Readonly<Record<string, T>>, key: string, what = "entry"): T {
  const value = map[key];
  if (value === undefined) {
    throw new Error(`expected ${what} "${key}", but the map has: ${Object.keys(map).join(", ")}`);
  }
  return value;
}

/** `value`, or a thrown error naming `what` — for an optional result of a lookup. */
export function defined<T>(value: T | null | undefined, what = "value"): T {
  if (value === undefined || value === null) {
    throw new Error(`expected ${what} to be defined`);
  }
  return value;
}
