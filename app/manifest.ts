import type { MetadataRoute } from "next";

import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/domain/config/site";
import { createT } from "@/lib/i18n/messages.server";

/**
 * https://enviria.it/manifest.webmanifest
 *
 * Written as a route rather than a static file so Next injects the
 * `rel="manifest"` link itself — which is why `coreMetadata` no longer declares
 * one.
 *
 * `start_url` is "/", the server-rendered landing, not the workspace: someone
 * installing the site from an open tab expects the shortcut to bring the site
 * back, and the workspace would throw them at a login screen. `scope` stays
 * inside the origin, so locale prefixes and in-site links keep the same
 * application instance instead of opening a browser tab.
 *
 * The name and description come from the English bundle. A manifest has one name
 * field with no localized variant that browsers actually read, so there is
 * nothing to key by locale; the language the visitor picked is still honored
 * once the app boots.
 *
 * Only the SVG the site already ships is listed, and deliberately nothing tagged
 * `maskable` or `monochrome`: the mark is a white glyph on a transparent field,
 * so claiming a safe zone or a tintable silhouette would advertise properties it
 * does not have. The dark `background_color` is what keeps it visible on the
 * splash screen. A proper maskable PNG set is the outstanding piece if installed
 * apps ever matter here.
 */
export default function manifest(): MetadataRoute.Manifest {
  const t = createT("en");

  return {
    id: "/",
    name: `${SITE_NAME} — ${SITE_TAGLINE}`,
    short_name: SITE_NAME,
    description: t("landing.heroDesc"),
    lang: "en",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0a0a0f",
    theme_color: "#0a0a0f",
    categories: ["productivity", "business", "utilities"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    screenshots: [
      {
        // The same generated card the social previews use, so the two can never
        // drift apart into different pictures of the same product.
        src: `${SITE_URL}/api/og?locale=en`,
        sizes: "1200x630",
        type: "image/png",
      },
    ],
  };
}
