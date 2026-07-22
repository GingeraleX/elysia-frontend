/**
 * theme.test.ts — decoding saved theme rows.
 *
 * The sidebar's row spacing has changed what it means twice: it moved from
 * Typography to Layout & Spacing, and it stopped being the padding inside a
 * row to become the gap between the rows. Rows saved before either move still
 * carry the value under the old names; the decoder must adopt it once (and let
 * an explicit layout value win), or every existing tenant would silently snap
 * back to the default spacing on first load.
 */

import { describe, expect, it } from "bun:test";

import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { asTenantTheme } from "./theme";

describe("decoding the white label", () => {
  it("keeps the strings a theme sets on fields the default leaves empty", () => {
    // A null default means "unset", not "must stay unset": the documentation
    // URL, the attribution text and the support address are strings a tenant
    // fills in, and they used to be dropped on the way in because a null
    // default and a string value are not of the same kind.
    const decoded = asTenantTheme({
      uuid: "wl-1",
      whiteLabel: {
        docsUrl: "https://weaviate.github.io/elysia/",
        poweredByText: "Powered by Weaviate",
        supportEmail: "support@example.test",
      },
    });
    expect(decoded?.whiteLabel.docsUrl).toBe("https://weaviate.github.io/elysia/");
    expect(decoded?.whiteLabel.poweredByText).toBe("Powered by Weaviate");
    expect(decoded?.whiteLabel.supportEmail).toBe("support@example.test");
  });

  it("leaves a field the theme says nothing about empty", () => {
    const decoded = asTenantTheme({ uuid: "wl-2" });
    expect(decoded?.whiteLabel.docsUrl).toBeNull();
    expect(decoded?.whiteLabel.poweredByText).toBeNull();
  });
});

describe("decoding the sidebar geometry", () => {
  it("fills the width default for rows saved before the slider existed", () => {
    const decoded = asTenantTheme({ uuid: "row-1", layout: { layoutPreset: "enviria" } });
    expect(decoded?.layout.sidebarWidthPx).toBe(DEFAULT_THEME.layout.sidebarWidthPx);
    expect(decoded?.layout.sidebarRowSpacingPx).toBe(DEFAULT_THEME.layout.sidebarRowSpacingPx);
  });

  it("adopts row spacing left behind in typography", () => {
    const decoded = asTenantTheme({
      uuid: "row-2",
      typography: { sidebarRowPaddingPx: 12 },
    });
    expect(decoded?.layout.sidebarRowSpacingPx).toBe(12);
    // The legacy key is not part of the typography contract any more.
    expect("sidebarRowPaddingPx" in (decoded?.typography ?? {})).toBe(false);
  });

  it("adopts the row padding a theme saved before the spacing became a gap", () => {
    const decoded = asTenantTheme({
      uuid: "row-4",
      layout: { sidebarRowPaddingPx: 9 },
    });
    expect(decoded?.layout.sidebarRowSpacingPx).toBe(9);
  });

  it("lets an explicit layout value win over the legacy one", () => {
    const decoded = asTenantTheme({
      uuid: "row-3",
      typography: { sidebarRowPaddingPx: 12 },
      layout: { sidebarRowSpacingPx: 5, sidebarWidthPx: 320 },
    });
    expect(decoded?.layout.sidebarRowSpacingPx).toBe(5);
    expect(decoded?.layout.sidebarWidthPx).toBe(320);
  });
});
