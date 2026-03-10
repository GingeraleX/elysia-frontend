import type { Metadata } from "next";

import { LandingScreen } from "@/app/components/landing-screen";
import { pageMetadata } from "@/app/config/site";
import { localeFromParam, readParams } from "@/app/i18n/server";

/**
 * The marketing page, one route per locale.
 *
 * A server component with a client subtree, which is the whole point: the page's
 * text, headings and links are in the HTML on the first byte, and the 3D scene
 * and the scroll choreography hydrate on top of it. Under the old root page a
 * crawler received a spinner and nothing else.
 *
 * No auth gate here either. The workspace is a separate document at "/app", so
 * this route has one job and can render it unconditionally.
 */

// Next 16 always hands route params to a page as a Promise; `readParams` still
// accepts a plain object so tests can call it without one.
type Params = Promise<{ locale: string }>;

export async function generateMetadata({
  params,
}: Readonly<{ params: Params }>): Promise<Metadata> {
  const { locale } = await readParams(params);
  return pageMetadata(localeFromParam(locale), { rest: "", use: "landing" });
}

export default async function LandingRoute({
  params,
}: Readonly<{ params: Params }>) {
  const { locale } = await readParams(params);

  // Keyed so a language switch, which is a document navigation, cannot be
  // reconciled against the previous language's tree even in the edge case
  // where the two routes share a segment shape.
  return <LandingScreen key={localeFromParam(locale)} />;
}
