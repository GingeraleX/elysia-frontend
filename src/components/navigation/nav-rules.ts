/**
 * Nav-item rules that do not depend on React.
 *
 * `splitEnviriaColumns` divides the flat nav list into the two
 * columns the Enviria layout renders, and `enviriaIconKeyFor` derives
 * the lookup key for the map from an item's own mode list. Both are
 * used inside the sidebar's Enviria branch, but neither needs the
 * sidebar's context to be tested.
 */
export interface NavItemSummary {
  /** The page ids this row stays highlighted on. */
  readonly mode: readonly string[];
}

/**
 * The Enviria layout renders nav items in two columns: the first
 * `ceil(n / 2)` rows in the primary column, the rest in the
 * secondary. Four everyday items split as 2 + 2; five (an admin
 * appended) split as 3 + 2. Splitting evenly with the primary
 * carrying the extra keeps the ⌘1–⌘4 keyboard hints in reading
 * order top-to-bottom, left column first.
 */
export function splitEnviriaColumns<T>(items: readonly T[]): {
  primary: readonly T[];
  secondary: readonly T[];
} {
  const midpoint = Math.ceil(items.length / 2);
  return {
    primary: items.slice(0, midpoint),
    secondary: items.slice(midpoint),
  };
}

/**
 * The Enviria icon map is keyed by the FIRST mode of each row (the
 * canonical page id), so a row with aliases still resolves to the
 * same icon. Missing keys fall through to the item's own icon; the
 * caller renders that fallback rather than nothing so an unmapped
 * page id does not disappear from the sidebar.
 */
export function enviriaIconKeyFor(item: NavItemSummary): string {
  return item.mode[0] ?? "";
}
