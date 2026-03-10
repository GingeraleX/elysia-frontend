import { notFound } from "next/navigation";

import { isLocale } from "@/app/i18n/locales";
import { readParams } from "@/app/i18n/server";

/**
 * The locale segment.
 *
 * Deliberately a pass-through: everything the layout has to contribute
 * (<html lang>, the providers, the JSON-LD) is already above it in
 * app/layout.tsx, and a second wrapper would only give the tree more places to
 * drift out of sync. What lives here is the one rule that cannot be enforced
 * anywhere else — a URL whose first segment is not a supported locale is a
 * page that does not exist.
 *
 * Middleware normally guarantees that, because it prefixes anything bare. This
 * is the seam for the cases it cannot: a request that bypasses middleware, a
 * direct hit on a built route, or a stale deployment handing out an old
 * address. Falling through to the localized 404 beats rendering a page whose
 * <title> is in Italian and whose body is in German.
 */

// Next 16 always hands route params to a layout as a Promise; `readParams`
// still accepts a plain object, which is what keeps the helper usable from
// tests that call it directly.
type Params = Promise<{ locale: string }>;

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Params;
}>) {
  const { locale } = await readParams(params);

  if (!isLocale(locale)) {
    notFound();
  }

  return <>{children}</>;
}
