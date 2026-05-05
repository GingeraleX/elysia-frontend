/**
 * Locale routing: which locale a request is in, and which one it should be.
 *
 * The set itself is the contract's (`@enviria/contracts/locale`), imported by
 * its own subpath so the edge middleware — this module's heaviest caller — does
 * not pull the package's TypeBox schemas into its bundle. The backend's `Locale`
 * union derives from the same tuple, which is what makes adding a language a
 * compile error in both applications at once instead of a silent drift.
 *
 * Still free of React and of JSON imports, so middleware, server components and
 * client components can all use it.
 */
import { isLocale, LOCALES, type Locale } from "@enviria/contracts/locale";

export { isLocale, LOCALES, type Locale };

/** Locale served at the bare URL ("/"). Others live at "/{locale}". */
export const DEFAULT_LOCALE: Locale = "en";

/** Read by middleware on every unprefixed request to pick the locale. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/**
 * The locales the site is willing to advertise to a crawler.
 *
 * `LOCALES` is what a visitor may switch to and what the app will render. This
 * is the narrower question of what may be *promised*: an hreflang entry, a
 * sitemap row or an indexable page all assert that the URL delivers copy in
 * that language, and eight of the ten bundles do not yet.
 *
 * `de`, `fr`, `es`, `pt`, `ja`, `nl`, `sv` and `zh` still carry the previous
 * landing design — 277 of the 292 `landing.*` keys resolve through the English
 * fallback, so those addresses serve an English page under `<html lang="de">`.
 * Indexing that is worse than not indexing it: the visit reads as a duplicate of
 * `/`, the language signal is a lie, and the real German page that replaces it
 * later inherits the history.
 *
 * Translating `landing.*` in frontend/locales/<locale>.json and adding the tag
 * here is the whole procedure. robots, sitemap, hreflang and the page's own
 * index directive all follow this one line.
 */
export const ADVERTISED_LOCALES: readonly Locale[] = ["en", "it"];

export function isAdvertisedLocale(locale: Locale): boolean {
  return ADVERTISED_LOCALES.includes(locale);
}

/** "it-IT", "IT", "pt_BR" → "pt". Returns null when unsupported. */
export function normalizeLocaleTag(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const base = tag.trim().toLowerCase().replace(/_/g, "-").split("-")[0];
  return isLocale(base) ? base : null;
}

/**
 * Best match from an Accept-Language header, ordered by q-value.
 * Ties keep the client's own order, and anything unsupported is skipped.
 */
export function pickLocaleFromAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;

  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      // No q parameter at all means "most preferred"; a present-but-unparsable
      // one is treated as an explicit zero below.
      const qPart = qParam?.split("=")[1];
      const q = qPart === undefined ? 1 : Number.parseFloat(qPart);
      return { tag, q: Number.isFinite(q) ? q : 0 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    const matched = normalizeLocaleTag(tag);
    if (matched) return matched;
  }
  return null;
}
