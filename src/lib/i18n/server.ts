import { headers } from "next/headers";

import { DEFAULT_LOCALE, normalizeLocaleTag, type Locale } from "./locales";

/**
 * The locale middleware resolved for this request.
 *
 * `await headers()` is written this way on purpose: on Next 14 `headers()`
 * returns the object and awaiting a non-thenable is a no-op, on Next 15+ it
 * returns a Promise and the await is required. One spelling works on both, so
 * the call sites do not have to be revisited when the upgrade lands.
 */
export async function getServerLocale(): Promise<Locale> {
  const headerList = await headers();
  return normalizeLocaleTag(headerList.get("x-locale")) ?? DEFAULT_LOCALE;
}

/**
 * Locale straight out of a route segment.
 *
 * Route params are the more direct source where one exists — it survives
 * proxies and header rewriting — so pages take the locale from `params` and
 * use getServerLocale() only where there is no segment to read.
 */
export function localeFromParam(param: string | string[] | undefined): Locale {
  return normalizeLocaleTag(Array.isArray(param) ? param[0] : param) ?? DEFAULT_LOCALE;
}

/**
 * Read route params without pinning the code to one Next version.
 *
 * `params` was a plain object up to Next 14 and became a Promise in Next 15 —
 * the single change that touches the most files in the upgrade. Awaiting
 * through this helper is correct on both: awaiting a non-thenable is a no-op,
 * and the signature accepts either shape, so the call sites stay untouched when
 * the version moves.
 */
export async function readParams<T extends Record<string, string | string[] | undefined>>(
  params: T | Promise<T>,
): Promise<T> {
  return await params;
}
