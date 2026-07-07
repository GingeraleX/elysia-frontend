/**
 * typography.test.tsx — the Typography editor panel.
 *
 * The two font selects used to paint an empty trigger on first load: Radix only
 * portals the selected item's text into the value node once the list has been
 * opened, and a draft saved by an older editor carries retired font literals
 * that match no option at all. These assertions pin the trigger to a resolved
 * label in both cases, and pin the sidebar-proportion sliders the panel offers.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { TenantTheme } from "@/domain/theme";
import { TypographySection } from "./typography";

function markup(theme: TenantTheme): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <TypographySection theme={theme} updateSection={() => {}} />
    </LocalizationProvider>,
  );
}

const count = (source: string, needle: string): number => source.split(needle).length - 1;

describe("the typography panel's font selects", () => {
  it("shows the resolved label without opening the list", () => {
    const html = markup(DEFAULT_THEME);
    expect(html).toContain("Space Grotesk");
    expect(html).toContain("JetBrains Mono");
  });

  it("still names a face when the draft carries a retired literal", () => {
    const legacy = {
      ...DEFAULT_THEME,
      typography: {
        ...DEFAULT_THEME.typography,
        fontFamily: "geist",
        monoFontFamily: "geist-mono",
      },
    } as unknown as TenantTheme;
    const html = markup(legacy);
    // The fallback label, not an empty trigger.
    expect(html).toContain("System");
  });
});

describe("the typography panel's sliders", () => {
  it("offers base, heading and the two sidebar display sizes", () => {
    const html = markup(DEFAULT_THEME);
    expect(count(html, 'type="range"')).toBe(4);
    expect(html).toContain("Sidebar Group Title Size");
    expect(html).toContain("Sidebar Brand Size");
    // Row spacing is a Layout & Spacing control now, not a typography one.
    expect(html).not.toContain("Sidebar Row Spacing");
  });
});
