/**
 * Nav-item rules that do not depend on React.
 *
 * `enviriaIconKeyFor` derives the lookup key for the icon map from an
 * item's own mode list. It is used inside the sidebar's Enviria branch,
 * but does not need the sidebar's context to be tested.
 */
export interface NavItemSummary {
  /** The page ids this row stays highlighted on. */
  readonly mode: readonly string[];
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
