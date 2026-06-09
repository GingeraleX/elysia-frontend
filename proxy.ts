import { NextResponse, type NextRequest } from "next/server";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  normalizeLocaleTag,
  pickLocaleFromAcceptLanguage,
} from "./src/lib/i18n/locales";
import { APP_SEGMENT, localePath } from "./src/lib/i18n/paths";

/**
 * Locale negotiation.
 *
 * Owns three jobs and nothing else:
 *   1. Decide the locale for a bare URL — cookie, then Accept-Language, then default.
 *   2. Rewrite that bare URL into its "/{locale}" page, so "/" and "/it" are the
 *      same route and only the language differs.
 *   3. Keep the legacy "/?page=…" and "/dashboard" deep links working.
 *
 * It rewrites rather than redirects. A redirect would show crawlers a different
 * address from the one people share, and would drop the visitor's language from
 * the canonical URL; a rewrite leaves the browser bar, the canonical and the
 * hreflang cluster all saying the same thing.
 *
 * The resolved locale travels to the server components in `x-locale`, which is
 * how the root layout renders <html lang> and the providers in the right
 * language without ever touching a client-only store.
 */

/** Paths that are files or framework endpoints, never pages to localise. */
function shouldSkip(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    // any asset or metadata endpoint with an extension: logo.svg, llms.txt,
    // robots.txt, sitemap.xml, manifest.webmanifest, .well-known/…
    /\.[a-z0-9]+$/i.test(pathname.split("/").pop() ?? "") ||
    pathname === "/opengraph-image" ||
    pathname === "/apple-icon" ||
    pathname === "/icon"
  );
}

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const pathname = url.pathname;

  if (shouldSkip(pathname)) return NextResponse.next();

  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];

  const fromCookie = normalizeLocaleTag(request.cookies.get(LOCALE_COOKIE)?.value);
  const fromHeader = pickLocaleFromAcceptLanguage(request.headers.get("accept-language"));
  const resolved = isLocale(firstSegment)
    ? firstSegment
    : (fromCookie ?? fromHeader ?? DEFAULT_LOCALE);

  const headers = new Headers(request.headers);
  headers.set("x-locale", resolved);

  /* Legacy: /dashboard predates the workspace path. */
  if (firstSegment === "dashboard") {
    const target = new URL(localePath(resolved, APP_SEGMENT), url);
    target.search = new URLSearchParams({ page: "chat" }).toString();
    return NextResponse.redirect(target, 307);
  }

  // Already prefixed — the {locale} segment owns the request.
  if (isLocale(firstSegment)) {
    /* The default locale owns the bare URL, so "/en/..." is one more address
       for a document that already has one. Collapse it permanently instead of
       letting both be indexable and split the ranking between them.

       This cannot spin. A redirect ends this request and starts a new one for
       "/", which is answered by a rewrite — and middleware is not re-entered
       for a rewritten request. So the cycle is /en → (308) → / → (rewrite) →
       /en, and it stops there because the last step never loops back. */
    if (firstSegment === DEFAULT_LOCALE) {
      const collapsed = new URL(url);
      collapsed.pathname = `/${segments.slice(1).join("/")}`;
      const redirected = NextResponse.redirect(collapsed, 308);
      /* "/en" is an explicit request for English. Record it, or the follow-up
         request would resolve from whatever the cookie already said and answer
         the address that asked for English in some other language. */
      redirected.cookies.set(LOCALE_COOKIE, DEFAULT_LOCALE, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      return redirected;
    }
    return NextResponse.next({ request: { headers } });
  }

  const [head, ...tail] = segments;

  /* Legacy: "/?page=chat" addressed the workspace through a query param. */
  const isWorkspacePath = head === APP_SEGMENT;
  const hasLegacyPageParam = pathname === "/" && url.searchParams.has("page");

  const targetSegments =
    isWorkspacePath || hasLegacyPageParam
      ? [resolved, APP_SEGMENT, ...tail]
      : [resolved, ...segments];

  const target = new URL(url);
  target.pathname = `/${targetSegments.join("/")}`;

  // Rewriting a path onto itself makes middleware re-enter forever.
  if (target.pathname === pathname) {
    return NextResponse.next({ request: { headers } });
  }

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = {
  // Everything except static chunks, images and files with an extension.
  // The precise exclusions live in shouldSkip() so this stays readable; the
  // regex only has to keep middleware off obvious assets, and it must keep
  // "/opengraph-image" out of the run.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
