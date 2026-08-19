/**
 * data-dashboard.test.tsx — the dashboard's control bar.
 *
 * The Enviria layout has no data sub-menu in its sidebar, so the dashboard
 * carries the door to the import page. The classic layout has one — its own
 * "Import Data" row — and must not grow a second door to the same page.
 *
 * The door must also be readable: it is the page's one primary action, and an
 * icon among four interchangeable utility squares is not a door a reader can
 * find. It therefore carries a visible label, not only a tooltip.
 *
 * A guest gets no door at all. The import page is frozen for guests behind
 * the read-only curtain, so a button that opens onto a frozen page is a
 * button that lies.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { RouterContext } from "@/contexts/router-context";
import { AuthContext } from "@/contexts/auth-context";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";

import Dashboard from "./data-dashboard";

type Preset = "default" | "enviria";

const themeValue = (preset: Preset): React.ContextType<typeof ThemeContext> => ({
  theme: { ...DEFAULT_THEME, layout: { ...DEFAULT_THEME.layout, layoutPreset: preset } },
  isLoading: false,
  updateSection: () => {},
  resetToTenantDefault: () => {},
  saveUserOverride: async () => {},
  clearUserOverride: async () => {},
  setColorMode: () => {},
  hasUnsavedChanges: false,
});

function dashboardMarkup(preset: Preset, isGuest: boolean): string {
  const auth = {
    user: isGuest ? null : { id: "owner", email: "owner@example.com", role: "OWNER" },
    isLoading: false,
    isGuest,
    login: async () => {},
    register: async () => ({ pending: false, message: "" }),
    logout: () => {},
    continueAsGuest: () => {},
  } as unknown as React.ContextType<typeof AuthContext>;

  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <ThemeContext.Provider value={themeValue(preset)}>
        <AuthContext.Provider value={auth}>
          <RouterContext.Provider value={{ currentPage: "data", changePage: () => {} }}>
            <Dashboard />
          </RouterContext.Provider>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </LocalizationProvider>,
  );
}

/**
 * The visible labels of the doors that open the import page.
 *
 * Only what a reader can see counts: the tags are stripped and the text is
 * trimmed, so an icon-only button — labelled for a screen reader by
 * aria-label, invisible to the eye — reads as no label at all.
 */
function importDoors(markup: string): string[] {
  return [...markup.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)]
    .map((match) =>
      (match[1] ?? "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((label) => label.includes("Import Data"));
}

describe("the dashboard's import door", () => {
  it("opens the import page in the Enviria layout, which has no sub-menu of its own", () => {
    expect(importDoors(dashboardMarkup("enviria", false))).toEqual(["Import Data"]);
  });

  it("gives the door a visible label — an icon among the utility squares is not findable", () => {
    const markup = dashboardMarkup("enviria", false);
    // The label is text inside the button, not an aria-label on an icon: the
    // reader has to recognise it without hovering anything.
    expect(markup).toContain(">Import Data<");
  });

  it("leaves the classic layout alone — its sub-menu already carries the row", () => {
    expect(importDoors(dashboardMarkup("default", false))).toEqual([]);
  });

  it("offers a guest no door — the page it opens is frozen for them", () => {
    expect(importDoors(dashboardMarkup("enviria", true))).toEqual([]);
  });
});
