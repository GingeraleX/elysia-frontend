"use client";

import { useCallback } from "react";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { LOCALE_COOKIE, type Locale } from "./locales";
import { appUrl, localePath, switchLocalePathname } from "./paths";

/**
 * Building links, and changing language.
 *
 * Two decisions worth stating, because both look arbitrary until they aren't:
 *
 * 1. The language comes from LocalizationProvider, not from usePathname(). The
 *    provider is seeded server-side from the locale middleware resolved, so it
 *    is right whether this page was requested by name or reached through a
 *    rewrite — and a path-parsing hook would have to guess which of the two it
 *    is looking at.
 *
 * 2. There are two ways to switch, and they are not interchangeable. The
 *    marketing page reloads, because its <title>, canonical and hreflang are
 *    rendered on the server and must move with the text. The workspace swaps in
 *    place, because a reload there throws away whatever the user was in the
 *    middle of filling in, and nothing about that document is server-rendered.
 *    Both write the cookie, so the address bar and the next page load agree
 *    either way.
 */
export function useLocale(): {
  locale: Locale;
  /** Path to the site in another locale, optionally at a sub-path. */
  localeHref: (next: Locale, rest?: string) => string;
  /** URL of a workspace view, locale-prefixed as needed. */
  hrefForApp: (page?: string, params?: Record<string, string | number | undefined>) => string;
  /** Switch language by loading that locale's document. Public pages only. */
  setLocale: (next: Locale) => void;
  /** Switch language without leaving this document. Workspace only. */
  setLocaleInPlace: (next: Locale) => void;
} {
  const { prefs, setPrefs } = useLocalization();
  const locale = prefs.language;

  const localeHref = useCallback(
    (next: Locale, rest: string = "") => localePath(next, rest),
    []
  );

  const hrefForApp = useCallback(
    (page?: string, params?: Record<string, string | number | undefined>) =>
      appUrl(locale, page, params),
    [locale]
  );

  const remember = useCallback((next: Locale) => {
    try {
      document.cookie = `${LOCALE_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
    } catch {
      // cookies blocked — the URL still carries the locale for this visit
    }
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      remember(next);
      // location.pathname is the address the visitor sees, which is what the
      // new locale has to be swapped into. The query rides along so switching
      // language never kicks you out of the view you were on.
      const base = switchLocalePathname(window.location.pathname, next);
      // Deliberate full navigation: the locale is read by server components,
      // so the document must be re-fetched for the new prefix — a client-side
      // push would keep the tree rendered under the previous locale.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`${base}${window.location.search}`);
    },
    [remember]
  );

  const setLocaleInPlace = useCallback(
    (next: Locale) => {
      remember(next);
      setPrefs({ language: next });
      // replaceState rather than a navigation: this app re-points its own
      // address for every view change already, and the language is no
      // different. Nothing else in the document is locale-derived on the
      // server, so there is nothing stale left behind but the metadata, which
      // the workspace deliberately does not have.
      window.history.replaceState(
        null,
        "",
        `${switchLocalePathname(window.location.pathname, next)}${window.location.search}`
      );
    },
    [remember, setPrefs]
  );

  return { locale, localeHref, hrefForApp, setLocale, setLocaleInPlace };
}
