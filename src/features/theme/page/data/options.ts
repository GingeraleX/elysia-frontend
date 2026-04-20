/**
 * One choice in a `Select` the theme editor renders.
 *
 * `value` is typed as the union the theme actually stores, so a select can only
 * offer values the config accepts; `labelKey`/`labelFallback` are the copy pair
 * every editor row carries (translation, then English).
 */
export type SelectOption<T extends string> = {
  value: T;
  labelKey: string;
  labelFallback: string;
};
