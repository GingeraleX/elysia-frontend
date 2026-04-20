import type { MetadataRoute } from "next";

import { SITE_URL, localeAlternates } from "@/domain/config/site";
import { ADVERTISED_LOCALES, DEFAULT_LOCALE } from "@/lib/i18n/locales";
import { canonicalUrl } from "@/lib/i18n/paths";

/**
 * https://enviria.it/sitemap.xml
 *
 * One entry per locale of the landing page, and nothing else. The workspace is
 * absent on purpose: it is `noindex`ed, blocked in robots.txt and empty without
 * a session, so listing it would only teach crawlers to waste budget on URLs
 * that can never rank.
 *
 * `en` is served from "/" and the others from "/{locale}", so the `<loc>` is
 * the same string the page's canonical tag emits — a sitemap that disagrees with
 * the canonical is worse than no sitemap. The `alternates.languages` block
 * repeats the hreflang set on every row, which is the equivalent of the link
 * tags in the head and lets a crawler that only reads the XML still see that
 * these URLs are translations of one page rather than duplicates.
 *
 * Only ADVERTISED_LOCALES appear. A locale whose landing copy has not been
 * written yet is still a working page for anyone who picks it from the language
 * menu; it is just not something this file claims exists.
 *
 * force-static: the URL list is derived from code, not from a database, so it
 * changes when the site is deployed and at no other time. The date below is
 * therefore the build date, which is the honest answer for "when did this page
 * last change" on a marketing page with no CMS behind it.
 */
export const dynamic = "force-static";

const LAST_MODIFIED = new Date();

export default function sitemap(): MetadataRoute.Sitemap {
  return ADVERTISED_LOCALES.map((locale) => ({
    url: canonicalUrl(SITE_URL, locale),
    lastModified: LAST_MODIFIED,
    changeFrequency: "weekly",
    // The default locale is the one x-default and the bare domain resolve to,
    // so it carries the weight the others share between them.
    priority: locale === DEFAULT_LOCALE ? 1 : 0.9,
    alternates: { languages: localeAlternates("") },
  }));
}
