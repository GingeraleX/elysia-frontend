/**
 * shell-layout.test.tsx — the shell's reconciliation contract.
 *
 * Switching layout preset (or toggling the background blob) used to remount the
 * entire page: the two presets returned different sibling arrays, so the
 * content wrapper sat at a different child index per preset and React — which
 * reconciles by index — tore the subtree down. That reset editor state such as
 * the theme page's open section. The shell now keeps two fixed slots: backdrop
 * first, content second, with every conditional swap happening inside the
 * backdrop slot. These assertions pin that structure for every preset/blob
 * combination so the content wrapper can never move again.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { TenantTheme } from "@/domain/theme";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { ShellLayout } from "./shell-layout";

const ROOT_OPEN = '<div class="relative w-full h-screen overflow-hidden bg-background">';
const BACKDROP_OPEN = '<div aria-hidden="true" class="pointer-events-none absolute inset-0 z-0">';
const CONTENT_OPEN = '<div class="relative z-10 w-full h-full">';
const SENTINEL = "<span>shell-content-sentinel</span>";

function markup(theme: TenantTheme): string {
  const value = {
    theme,
    isLoading: false,
    updateSection: () => {},
    resetToTenantDefault: () => {},
    saveUserOverride: async () => {},
    clearUserOverride: () => {},
    setColorMode: () => {},
    hasUnsavedChanges: false,
  };
  return renderToStaticMarkup(
    <ThemeContext.Provider value={value}>
      <ShellLayout>
        <span>shell-content-sentinel</span>
      </ShellLayout>
    </ThemeContext.Provider>,
  );
}

function variant(preset: "default" | "enviria", showBlob: boolean): TenantTheme {
  return {
    ...DEFAULT_THEME,
    layout: { ...DEFAULT_THEME.layout, layoutPreset: preset },
    components: { ...DEFAULT_THEME.components, showBlobInBackground: showBlob },
  };
}

const VARIANTS: Array<[string, TenantTheme]> = [
  ["default + blob", variant("default", true)],
  ["default, no blob", variant("default", false)],
  ["enviria + blob", variant("enviria", true)],
  ["enviria, no blob", variant("enviria", false)],
];

describe("the shell's fixed-slot structure", () => {
  it("opens with the backdrop slot in every preset/blob combination", () => {
    for (const [name, theme] of VARIANTS) {
      const html = markup(theme);
      expect(html.startsWith(ROOT_OPEN + BACKDROP_OPEN), name).toBe(true);
    }
  });

  it("keeps the content wrapper byte-identical and in the same slot everywhere", () => {
    const tails = VARIANTS.map(([name, theme]) => {
      const html = markup(theme);
      const at = html.indexOf(CONTENT_OPEN);
      expect(at, name).toBeGreaterThan(-1);
      return html.slice(at);
    });
    for (const tail of tails) {
      expect(tail).toBe(`${CONTENT_OPEN}${SENTINEL}</div></div>`);
    }
  });

  it("swaps the enviria atmosphere inside the backdrop slot, never around it", () => {
    for (const [name, theme] of VARIANTS) {
      const html = markup(theme);
      const contentAt = html.indexOf(CONTENT_OPEN);
      const backdrop = html.slice(0, contentAt);
      const isEnviria = theme.layout.layoutPreset === "enviria";
      // The soft grid is the enviria marker; it must live before the content.
      expect(backdrop.includes("64px 64px"), name).toBe(isEnviria);
    }
  });
});
