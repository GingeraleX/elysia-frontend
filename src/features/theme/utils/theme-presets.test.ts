/**
 * theme-presets.test.ts — the built-in Elysia preset against upstream.
 *
 * The preset exists to be the upstream Elysia interface: same page, same
 * palette, same type. Upstream declares its palette as a block of HSL tokens
 * in its own stylesheet (upstream/elysia-frontend-main/app/globals.css), and
 * the fork's theme reaches the browser as the same set of CSS variables. So
 * the two can be compared as values: this test reads the preset through the
 * injector and asserts the variables it publishes are upstream's tokens, to
 * the digit.
 *
 * The tokens are written out here rather than read from the upstream folder:
 * that folder is a local reference snapshot, not part of the repository, so a
 * test that depended on it would fail on a machine that never fetched it.
 */

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { TenantTheme } from "@/domain/theme";
import { themeToCssVarMap } from "./css-var-injector";
import { BUILT_IN_PRESETS } from "./theme-presets";
import { asTenantTheme } from "@/lib/queries/theme";
import { packageRoot } from "../../../../tests/support/source-scan";

/**
 * Upstream's own tokens, to the digit.
 *
 * From the `:root` block of upstream/elysia-frontend-main/app/globals.css.
 * Written out here rather than read from the upstream folder: that folder is a
 * local reference snapshot, not part of the repository, so a test that
 * depended on it would fail on a machine that never fetched it.
 */
const UPSTREAM_TOKENS: Record<string, string> = {
  "--background": "0 0% 9%",
  "--background_alt": "0 0% 14%",
  "--foreground": "0 0% 18%",
  "--foreground_alt": "0 0% 20%",
  "--primary": "0 0% 95%",
  "--secondary": "0 0% 50%",
  "--accent": "151 46% 51%",
  "--background_accent": "151 52% 28%",
  "--highlight": "202 54% 59%",
  "--error": "353 49% 44%",
  "--background_error": "340 52% 25%",
  "--warning": "18 72% 49%",
  "--accent-foreground": "134 80% 32%",
};

/** The preset, as the theme the injector would be handed. */
function elysiaPreset(): TenantTheme {
  const preset = BUILT_IN_PRESETS.find((entry) => entry.name === "Elysia");
  if (!preset) throw new Error("the Elysia preset is missing");
  return {
    ...preset,
    uuid: "elysia-preset",
    tenant_id: "",
    created_at: "",
    updated_at: "",
  };
}

/** The variables the preset publishes to the browser. */
function published(): Record<string, string> {
  return themeToCssVarMap(elysiaPreset());
}

/** The variables a theme publishes, once it has been through the decoder. */
function publishedAfterDecoding(): Record<string, string> {
  const decoded = asTenantTheme(elysiaPreset());
  if (!decoded) throw new Error("the Elysia preset does not decode");
  return themeToCssVarMap(decoded);
}

describe("the built-in Elysia preset", () => {
  it("publishes upstream's palette, to the digit", () => {
    const vars = published();
    for (const [token, expected] of Object.entries(UPSTREAM_TOKENS)) {
      expect(`${token}: ${vars[token]}`).toBe(`${token}: ${expected}`);
    }
  });

  it("keeps upstream's palette after the decoder a saved theme goes through", () => {
    // A saved preset is read back through the decoder, which overlays it onto
    // the packaged default. A value the overlay cannot carry — a null over a
    // default that already holds a colour — is where a preset silently becomes
    // another palette: the raw preset looked right, and the browser showed the
    // Enviria text colours instead of upstream's.
    const vars = publishedAfterDecoding();
    for (const [token, expected] of Object.entries(UPSTREAM_TOKENS)) {
      expect(`${token}: ${vars[token]}`).toBe(`${token}: ${expected}`);
    }
  });

  it("publishes upstream's radius", () => {
    // Upstream declares --radius: 0.5rem, and its root font size is 16px, so
    // the radius is 8px.
    expect(published()["--radius"]).toBe("8px");
  });

  it("is written in upstream's type, at upstream's sizes", () => {
    const { typography } = elysiaPreset();
    // Upstream's body face is Space Grotesk, its root font size is the
    // browser's own 16px, and it ships no mono face of its own.
    expect(typography.fontFamily).toBe("space-grotesk");
    expect(typography.baseFontSizePx).toBe(16);
    expect(typography.monoFontFamily).toBe("system");
    // Upstream's sidebar wordmark is `text-sm font-bold`.
    expect(typography.sidebarBrandSizePx).toBe(14);
  });

  it("wears upstream's shell", () => {
    const { layout, components } = elysiaPreset();
    // The classic shell: a fixed sidebar beside the page, 16rem wide.
    expect(layout.layoutPreset).toBe("default");
    expect(layout.sidebarWidthPx).toBe(256);
    expect(layout.sidebarVariant).toBe("default");
    // Upstream's buttons are rounded-lg (its own radius) and its surfaces
    // carry no shadow.
    expect(components.buttonRoundness).toBe("rounded");
    expect(components.cardStyle).toBe("flat");
  });

  it("shows the sphere where upstream shows it", () => {
    // Upstream's empty chat carries the sphere behind the welcome text, and
    // its sidebar carries none.
    const { components } = elysiaPreset();
    expect(components.showBlobInChat).toBe(true);
    expect(components.showBlobInSidebar).toBe(false);
    expect(components.showBlobInBackground).toBe(false);
  });

  it("keeps upstream's own globe settings", () => {
    // The sphere is upstream's scene, so it moves with upstream's numbers.
    const { blob } = elysiaPreset();
    expect(blob.distortionStrength).toBe(0.3);
    expect(blob.displacementStrength).toBe(0.15);
  });

  it("is branded as Elysia, with upstream's footer rows", () => {
    const { whiteLabel } = elysiaPreset();
    expect(whiteLabel.brandName).toBe("Elysia");
    // Upstream's sidebar footer carries a Github row next to the documentation
    // one, and its attribution row reads "Powered by Weaviate" beside the
    // Weaviate logo.
    expect(whiteLabel.showGithubLink).toBe(true);
    expect(whiteLabel.showDocumentation).toBe(true);
    expect(whiteLabel.poweredByText).toBe("Powered by Weaviate");
    expect(whiteLabel.poweredByLogoUrl).toBe("/weaviate-logo.svg");
  });
});

describe("the stylesheet the preset leans on", () => {
  const stylesheet = readFileSync(join(packageRoot, "app/globals.css"), "utf8");

  it("keeps upstream's alternate accents", () => {
    // The two alternate accents are the stylesheet's own tokens — the injector
    // writes no palette field for them — so upstream's values have to survive
    // in the stylesheet for the badges and the rating stars to be upstream's
    // colours.
    expect(stylesheet).toContain("--alt_color_a: 172 83% 55%");
    expect(stylesheet).toContain("--alt_color_b: 71 61% 64%");
  });

  it("reads the color mode from the attribute the injector writes", () => {
    // The injector marks the mode with data-theme-mode. A stylesheet that
    // keyed on another name would leave the light palette's own values
    // unreachable, and the first paint would show the dark ones.
    expect(stylesheet).toContain('[data-theme-mode="light"]');
    expect(stylesheet).not.toContain("[data-color-mode=");
  });
});
