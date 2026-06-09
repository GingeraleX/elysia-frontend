import { llmsFullTxt } from "@/domain/config/llms";

/**
 * https://…/llms-full.txt — the long-form companion linked from /llms.txt.
 *
 * Generated for the same reason and under the same conditions: see
 * app/llms.txt/route.ts. The copy lives in app/config/llms.ts beside the short
 * document it extends, so the two cannot drift apart on the brand, the URLs or
 * the "last updated" date they both carry.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsFullTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=86400",
    },
  });
}
