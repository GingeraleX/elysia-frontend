import type { Metadata } from "next";

import { NotFoundBody } from "@/app/components/not-found-body";
import { getServerLocale } from "@/app/i18n/server";

/**
 * The 404 a visitor actually sees.
 *
 * Served with a real 404 status, not a soft-200: an address that leads nowhere
 * has to say so, or it gets indexed and the page it used to be stays in the
 * long tail for years. And it renders inside the locale layout, so it keeps the
 * theme, the fonts, the correct <html lang> and a way back into the site in
 * every language rather than only this one.
 *
 * The locale comes from the request headers because a not-found boundary is not
 * handed route params — there is no segment to read, which is the whole reason
 * middleware publishes `x-locale` instead of leaving pages to parse the URL.
 *
 * See app/not-found.tsx for why this is in the document on hydration rather than
 * in the first byte on Next 14, and why the upgrade needs no change here.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function LocaleNotFound() {
  const locale = await getServerLocale();
  return <NotFoundBody locale={locale} />;
}
