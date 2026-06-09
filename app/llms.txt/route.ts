import { llmsTxt } from "@/domain/config/llms";

/**
 * https://…/llms.txt — the entry point AI crawlers are pointed at by robots.txt.
 *
 * A route rather than a file in public/: the document names the product, and the
 * name is a build-time constant (DEFAULT_BRAND_NAME → SITE_NAME), not a literal.
 * The static file was removed, because a file in public/ at the same path can
 * shadow the route and serve the old, unbranded text.
 *
 * middleware.shouldSkip() lets any pathname whose last segment has an extension
 * through untouched, so no locale prefix is rewritten onto this URL and the
 * address stays the one robots.txt and llms-full.txt publish.
 *
 * force-static: the body is assembled from build-time constants only, so it is
 * rendered once during `next build` and served from the prerender manifest —
 * the same cost as the file it replaces, with no per-request work.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // The text changes when the site is rebuilt and never in between, so a
      // shared cache may hold it for a day; a browser revalidates each visit.
      "Cache-Control": "public, max-age=0, s-maxage=86400",
    },
  });
}
