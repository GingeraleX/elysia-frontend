import type { Metadata } from "next";

import { NotFoundBody } from "@/app/components/not-found-body";
import { getServerLocale } from "@/app/i18n/server";

/**
 * Last-resort 404, for a request that never reached the locale tree.
 *
 * Two ways in: a first path segment that is not a supported locale, which
 * app/[locale]/layout.tsx rejects from above its own boundary, and a request
 * that bypassed middleware entirely. Localizing it from the same header the
 * rest of the site uses means even the fallback answers in the language the
 * visitor would have been served.
 *
 * On Next 14 this boundary is rendered on the server into the RSC payload but
 * not serialized into the HTML of the error document, so the visible page
 * appears on hydration. That is the framework's behaviour, measured here on
 * 14.2.25: even a path matching no route at all, where no application code
 * runs, gets the same treatment. The status code is a genuine 404 either way,
 * which is the part that decides what a crawler does with the address — the
 * copy on a page that is excluded from the index anyway is for the human
 * reading it. Next 15 and 16 serialize this tree into the document, so the
 * upgrade makes it server-rendered with nothing to change here.
 */
export const metadata: Metadata = {
  // The framework already marks the 404 document noindex, while the root
  // layout's index directive is inherited into it, which leaves two robots
  // tags that disagree. Saying it here as well means whichever one wins, the
  // answer is the same: not for indexing, links still crawlable.
  robots: { index: false, follow: true },
};

export default async function RootNotFound() {
  const locale = await getServerLocale();
  return <NotFoundBody locale={locale} />;
}
