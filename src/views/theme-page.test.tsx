/**
 * theme-page.test.tsx — the editor's first paint.
 *
 * The mobile section picker used a bare Radix <SelectValue />, which paints an
 * empty trigger until the list has been opened once: the selected item's text
 * is portaled into the value node only on open. The trigger now carries the
 * resolved label itself. These assertions pin that label and the desktop rail
 * so neither surface can go blank again.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AuthContext } from "@/contexts/auth-context";
import { LocalizationProvider } from "@/contexts/localization-context";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import ThemePage from "./theme-page";

function markup(): string {
  const auth = {
    user: null,
    isLoading: false,
    isGuest: false,
    login: async () => {},
    register: async () => ({ pending: false, message: "" }),
    logout: () => {},
    continueAsGuest: async () => {},
  };
  const theme = {
    theme: DEFAULT_THEME,
    isLoading: false,
    updateSection: () => {},
    resetToTenantDefault: () => {},
    saveUserOverride: async () => {},
    clearUserOverride: () => {},
    setColorMode: () => {},
    hasUnsavedChanges: false,
  };
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <AuthContext.Provider value={auth}>
        <ThemeContext.Provider value={theme}>
          <ThemePage />
        </ThemeContext.Provider>
      </AuthContext.Provider>
    </LocalizationProvider>,
  );
}

describe("the theme editor's first paint", () => {
  it("names the open section in the mobile picker without opening it", () => {
    const html = markup();
    const at = html.indexOf('<div class="flex lg:hidden w-full">');
    expect(at).toBeGreaterThan(-1);
    // The trigger button inside the mobile picker. A bare SelectValue would
    // leave it empty until the list has been opened once.
    const trigger = html.slice(at, html.indexOf("</button>", at));
    expect(trigger).toContain("Color Palette");
  });

  it("offers every section in the desktop rail", () => {
    const html = markup();
    for (const label of [
      "Logo &amp; name",
      "Color Palette",
      "Typography",
      "Layout &amp; Spacing",
      "Components",
      "Blob / 3D",
    ]) {
      expect(html).toContain(label);
    }
  });
});
