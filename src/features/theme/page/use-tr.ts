/**
 * Translation with a fallback, for a page whose copy is mostly English defaults.
 *
 * `t()` returns the key itself when a locale has no entry for it, which is
 * indistinguishable from a translation that legitimately equals its key. Every
 * row in the theme editor therefore carries an English fallback and asks one
 * question: did this key resolve? `translateOr` is that question, as a function
 * over any `t`, so the rule can be tested without a provider.
 */

import { useLocalization } from "@/contexts/localization-context";

import type { Translate } from "@/contexts/localization-context";

export type { Translate } from "@/contexts/localization-context";

/**
 * The translation, or `fallback` when the key did not resolve.
 *
 * A resolved translation is returned even when it happens to equal the fallback:
 * the comparison is against the key, not against the English text.
 */
export function translateOr(t: Translate, key: string, fallback: string): string {
  const value = t(key);
  return value === key ? fallback : value;
}

/** The same rule bound to the active locale. */
export function useTr(): (key: string, fallback: string) => string {
  const { t } = useLocalization();
  return (key, fallback) => translateOr(t, key, fallback);
}
