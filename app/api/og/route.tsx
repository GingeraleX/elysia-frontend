import { ImageResponse } from "next/og";

import { SITE_NAME, SITE_URL, pageTitle } from "@/app/config/site";
import { DEFAULT_LOCALE, normalizeLocaleTag, type Locale } from "@/app/i18n/locales";
import { createT } from "@/app/i18n/messages.server";

/**
 * The generated social preview: /api/og?locale=xx
 *
 * Reachable as a plain URL so it can be cached by the CDN, warmed by a crawler
 * fetching the tag, and pointed at directly from a manifest screenshot. The
 * locale arrives as a query rather than a path segment because the share card is
 * an asset, not a page: giving it a locale-shaped path would put a fake document
 * URL in front of robots.txt's idea of what the site contains.
 *
 * A route handler rather than the `opengraph-image.tsx` convention on purpose —
 * that convention injects its own og:image tag, and every page here already sets
 * one with its own localized title, so following it would put two different
 * images on the same document.
 *
 * Edge runtime, which is not about where it runs but about which entry of
 * `@vercel/og` webpack picks: the node entry starts with a module-scope
 * `readFileSync(fileURLToPath(join(import.meta.url, "../noto-sans….ttf")))`, and
 * on Windows `path.join` turns the leading `file:///` into `.\file:\`, so
 * `fileURLToPath` throws ERR_INVALID_URL while the module is still being
 * evaluated. Nothing can dodge that from the outside — not even passing `fonts`
 * explicitly, because the crash happens before a request exists. The edge entry
 * carries its font and wasm payloads through the bundler instead and has no such
 * read. Next runs it in a V8 sandbox on Node for both `next start` and the
 * standalone server (`edge-runtime-webpack.js` and `edge-chunks/` are part of
 * `.next/standalone`), so this works on a Windows workstation and in the Linux
 * container alike, and nothing is fetched at request time — what an air-gapped
 * deploy needs.
 */
export const runtime = "edge";

const size = { width: 1200, height: 630 };

const BG = "#0a0a0f";
const FG = "#f4f4f5";
const MUTED = "#a1a1aa";
const ACCENT = "#34d399";

/**
 * Gradient stop offsets always carry a unit.
 *
 * satori's gradient grammar reads a stop as "color, then percentage | keyword |
 * px | em" — a bare `0` is not one of those, so it is left in the input, the
 * stop list ends early, and the parser then demands the closing parenthesis it
 * never reaches: `Missing )` with `0, rgba(...) 46%)` as the unparsed remainder.
 * Two things this rules out, both of which I guessed wrong first: `rgba()` inside
 * a gradient is fine (it has its own production), and the number of layers is not
 * the issue. One layer anyway, because the entry point parses a single gradient
 * and rejects anything left over after it, so a comma-separated list of layers is
 * a second thing to not be sure about for no gain — the corner glow is what sells
 * the card, and it survives at 20% opacity on its own.
 */
const GLOW = "radial-gradient(circle at 88% 8%, rgba(52,211,153,0.20) 0%, rgba(10,10,15,0) 46%)";

/**
 * Cards are refetched by each platform once per URL and a locale's copy only
 * changes on deploy. One week is long enough to survive a launch spike and short
 * enough to self-heal.
 *
 * Applied to the finished response rather than passed as an option: ImageResponse
 * seeds its own `public, immutable, no-transform, max-age=31536000` and
 * `options.headers` is appended to that instead of replacing it, so passing it in
 * leaves two `max-age` directives and an `immutable` this URL cannot honour — it
 * carries no version to bust a stale copy with.
 */
const CACHE_CONTROL = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const locale: Locale = normalizeLocaleTag(params.get("locale")) ?? DEFAULT_LOCALE;
  const t = createT(locale);

  const description = t("landing.heroDesc");
  const chipKeys = [
    "landing.statPrivacy",
    "landing.statScale",
    "landing.statAudit",
    "landing.statEgress",
  ];
  // createT() hands the key back when neither the locale nor English has it, so
  // a placeholder could otherwise end up printed on the card.
  const chips = Array.from(new Set(chipKeys.map((key) => t(key))))
    .filter((value) => value.length > 0 && !value.includes("."));

  const response = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          backgroundColor: BG,
          backgroundImage: GLOW,
          color: FG,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex",
              width: 56,
              height: 56,
              borderRadius: 16,
              border: `2px solid ${ACCENT}`,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: ACCENT }}>
              {SITE_NAME.slice(0, 1)}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
              {SITE_NAME}
            </div>
            <div style={{ display: "flex", fontSize: 20, color: MUTED }}>
              {t("landing.tagline")}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: -2,
              maxWidth: 1000,
            }}
          >
            {pageTitle(locale)}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              lineHeight: 1.4,
              color: MUTED,
              maxWidth: 940,
            }}
          >
            {description}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {chips.map((chip) => (
              <div
                key={chip}
                style={{
                  display: "flex",
                  fontSize: 19,
                  padding: "10px 20px",
                  borderRadius: 999,
                  border: "1px solid rgba(244,244,245,0.22)",
                  color: FG,
                }}
              >
                {chip}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 22, color: ACCENT }}>
            {SITE_URL.replace(/^https?:\/\//, "")}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
  response.headers.set("Cache-Control", CACHE_CONTROL);
  return response;
}
