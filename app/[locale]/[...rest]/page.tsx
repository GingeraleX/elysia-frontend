import { notFound } from "next/navigation";

/**
 * Anything under a locale that is not a real route.
 *
 * Without this file Next would answer an unknown path with its own generic 404
 * — no theme, no language, no way home. Routing it through notFound() instead
 * hands it to the locale's boundary, which renders in the language the address
 * was asked for and still returns a genuine 404 status.
 *
 * The concrete routes win this match: "app/[locale]/page.tsx" and
 * "app/[locale]/app/page.tsx" are more specific than a catch-all at the same
 * level, so adding this never swallows the landing or the workspace.
 */
export default function LocaleCatchAll() {
  notFound();
}
