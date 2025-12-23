import { redirect } from "next/navigation";

import { getServerLocale } from "@/app/i18n/server";
import { appUrl } from "@/app/i18n/paths";

/**
 * Legacy entry point.
 *
 * The workspace used to be the whole site, addressed as `/?page=chat`, and
 * `/dashboard` was an alias for it. Both spellings still turn up in old links,
 * bookmarks and mail clients, so this route exists to keep them working.
 *
 * Middleware already answers `/dashboard` with a 307 before this component is
 * ever reached, which means the redirect below is the fallback for a request
 * that skipped middleware — a static export, a direct render in a test, a
 * misconfigured proxy. Resolving the locale from the same header the rest of the
 * site uses keeps that fallback in the visitor's language instead of silently
 * dropping them into English.
 *
 * A 307, via redirect(), rather than a rewrite: the old URL has no content of its
 * own, so it should hand its PageRank to the new location and then leave the
 * index. It is deliberately not in sitemap.xml, and robots.txt disallows it.
 */
export default async function DashboardPage() {
  redirect(appUrl(await getServerLocale(), "chat"));
}
