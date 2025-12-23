import {
  DEFAULT_LOCALE,
  LOCALES,
  isLocale,
  normalizeLocaleTag,
  type Locale,
} from "./locales";

/**
 * Path helpers shared by middleware, server components and client components.
 *
 * URL model (next-intl's "as-needed" prefixing):
 *   "/"            → the landing page, in the visitor's language
 *   "/{locale}"    → the landing page, explicit locale
 *   "/app"         → the authenticated workspace, default locale
 *   "/{locale}/app"→ the authenticated workspace, explicit locale
 *
 * Because the default locale owns the bare URL, every helper collapses
 * "/{defaultLocale}" back to "/" — canonical, sitemap and hreflang then all
 * agree with the address the browser actually sees, which is what stops the
 * site from shipping two indexable URLs per page.
 */

/** First segment of the workspace app. Not locale-prefixed in the URL for "en". */
export const APP_SEGMENT = "app";

/** Pages that must never be locale-prefixed or rewritten by middleware. */
export const RESERVED_SEGMENTS = ["dashboard"] as const;

export function isReservedPath(pathname: string): boolean {
  return RESERVED_SEGMENTS.some(
    (seg) => pathname === `/${seg}` || pathname.startsWith(`/${seg}/`)
  );
}

/** "it/app" → { locale: "it", rest: "app" } · "/app" → { locale: "en", rest: "app" } */
export function splitPathname(pathname: string): { locale: Locale; rest: string } {
  const [first, ...tail] = pathname.split("/").filter(Boolean);
  if (isLocale(first)) return { locale: first, rest: tail.join("/") };
  return { locale: DEFAULT_LOCALE, rest: [first, ...tail].filter(Boolean).join("/") };
}

export function localeFromPathname(pathname: string): Locale {
  return splitPathname(pathname).locale;
}

/** localePath("en", "app") → "/app" · localePath("it", "") → "/it" */
export function localePath(locale: Locale, rest: string | ""): string {
  const clean = String(rest ?? "").replace(/^\/+|\/+$/g, "");
  if (locale === DEFAULT_LOCALE) return clean ? `/${clean}` : "/";
  return clean ? `/${locale}/${clean}` : `/${locale}`;
}

/** Absolute, canonical URL for a locale. */
export function canonicalUrl(siteUrl: string, locale: Locale, rest: string | "" = ""): string {
  return `${siteUrl.replace(/\/$/, "")}${localePath(locale, rest)}`;
}

/**
 * URL of a workspace view. The workspace stays a single client-rendered shell
 * addressed with ?page=, so only the base path is locale-aware here.
 */
export function appUrl(
  locale: Locale,
  page?: string,
  params?: Record<string, string | number | undefined>
): string {
  const search = new URLSearchParams();
  if (page) search.set("page", page);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return `${localePath(locale, APP_SEGMENT)}${qs ? `?${qs}` : ""}`;
}

/** Rewrite the locale prefix of an existing pathname, preserving its tail. */
export function switchLocalePathname(pathname: string, next: Locale): string {
  const { rest } = splitPathname(pathname);
  return localePath(next, rest);
}

/** Every pathname the workspace can be served from, across all locales. */
const APP_PATHNAMES = LOCALES.map((l) => localePath(l, APP_SEGMENT));

/**
 * True when the address is the workspace document itself, whatever locale it is
 * in. Anything that used to ask `pathname === "/"` means this now: the landing
 * owns "/" and the app moved to its own path, so the old test would silently
 * stop matching and take its side effects with it.
 */
export function isAppPathname(pathname: string): boolean {
  return APP_PATHNAMES.includes(pathname);
}

/** Locale of the document being rendered, for code outside React. */
export function documentLocale(): Locale {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  return normalizeLocaleTag(document.documentElement.lang) ?? DEFAULT_LOCALE;
}
