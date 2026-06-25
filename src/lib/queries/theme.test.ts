/**
 * theme.test.ts — decoding saved theme rows.
 *
 * Sidebar row spacing moved from Typography to Layout & Spacing. Rows saved
 * before the move still carry the value under typography; the decoder must
 * adopt it once (and let an explicit layout value win), or every existing
 * tenant would silently snap back to the default spacing on first load.
 */

import { describe, expect, it } from "bun:test";

import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { asTenantTheme } from "./theme";

describe("decoding the sidebar geometry", () => {
  it("fills the width default for rows saved before the slider existed", () => {
    const decoded = asTenantTheme({ uuid: "row-1", layout: { layoutPreset: "enviria" } });
    expect(decoded?.layout.sidebarWidthPx).toBe(DEFAULT_THEME.layout.sidebarWidthPx);
    expect(decoded?.layout.sidebarRowPaddingPx).toBe(DEFAULT_THEME.layout.sidebarRowPaddingPx);
  });

  it("adopts row spacing left behind in typography", () => {
    const decoded = asTenantTheme({
      uuid: "row-2",
      typography: { sidebarRowPaddingPx: 12 },
    });
    expect(decoded?.layout.sidebarRowPaddingPx).toBe(12);
    // The legacy key is not part of the typography contract any more.
    expect("sidebarRowPaddingPx" in (decoded?.typography ?? {})).toBe(false);
  });

  it("lets an explicit layout value win over the legacy one", () => {
    const decoded = asTenantTheme({
      uuid: "row-3",
      typography: { sidebarRowPaddingPx: 12 },
      layout: { sidebarRowPaddingPx: 5, sidebarWidthPx: 320 },
    });
    expect(decoded?.layout.sidebarRowPaddingPx).toBe(5);
    expect(decoded?.layout.sidebarWidthPx).toBe(320);
  });
});
