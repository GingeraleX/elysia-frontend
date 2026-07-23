/**
 * classic-sidebar.test.tsx — the classic layout's top-level nav.
 *
 * The classic layout carries a Settings row: it sits below Data, and it is the
 * way in. The Enviria layout does not have one — its profile card keeps the
 * gear, and two doors to the same room is one too many.
 *
 * The assertions read the rendered sidebar, so the row is pinned where it lands
 * and not only where it is written. A guest gets no row: the gear was hidden
 * from guests for the same reason, and the row replaces the gear rather than
 * adding a door of its own.
 */

import { describe, expect, it, mock } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocalizationProvider } from "@/contexts/localization-context";
import { ConversationContext, defaultConversationContext } from "@/contexts/conversation/context";
import { RouterContext } from "@/contexts/router-context";
import { AuthContext } from "@/contexts/auth-context";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import { SidebarProvider } from "../ui/sidebar";

void mock.module("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("section=profile"),
}));

// The Enviria footer draws the profile card, which reads the account's own
// settings over the network. The nav rows need none of it.
void mock.module("@/lib/queries/settings", () => ({
  useProfileQuery: () => ({ data: undefined }),
}));

const { default: SidebarComponent } = await import("./sidebar-component");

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

const account = {
  login: async () => {},
  register: async () => ({ pending: false, message: "" }),
  logout: () => {},
  continueAsGuest: () => {},
};

const signedIn = {
  ...account,
  user: { id: "owner", email: "owner@example.com", role: "OWNER" },
  isLoading: false,
  isGuest: false,
} as unknown as React.ContextType<typeof AuthContext>;

const guest = {
  ...account,
  user: null,
  isLoading: false,
  isGuest: true,
} as unknown as React.ContextType<typeof AuthContext>;

function sidebarMarkup(
  preset: Preset,
  auth: React.ContextType<typeof AuthContext>,
  currentPage = "settings",
): string {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <ThemeContext.Provider value={themeValue(preset)}>
        <AuthContext.Provider value={auth}>
          <RouterContext.Provider value={{ currentPage, changePage: () => {} }}>
            <QueryClientProvider client={client}>
              <ConversationContext.Provider value={{ ...defaultConversationContext }}>
                <SidebarProvider>
                  <SidebarComponent />
                </SidebarProvider>
              </ConversationContext.Provider>
            </QueryClientProvider>
          </RouterContext.Provider>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </LocalizationProvider>,
  );
  client.clear();
  return html;
}

const count = (markup: string, needle: string): number => markup.split(needle).length - 1;

describe("the classic layout's top-level rows", () => {
  it("carries a Settings row below Data", () => {
    const markup = sidebarMarkup("default", signedIn);

    expect(count(markup, ">Settings<")).toBe(1);
    expect(markup.indexOf(">Data<")).toBeGreaterThanOrEqual(0);
    expect(markup.indexOf(">Data<")).toBeLessThan(markup.indexOf(">Settings<"));
  });

  it("gives a guest no row — the gear it replaces was hidden from guests too", () => {
    const markup = sidebarMarkup("default", guest);

    expect(markup).not.toContain(">Settings<");
  });

  it("gives the Enviria layout no row — its profile card keeps the gear", () => {
    const markup = sidebarMarkup("enviria", signedIn);

    expect(markup).not.toContain(">Settings<");
  });
});

describe("the sidebar's own door", () => {
  it("gives the Enviria layout the handle that slides its panel", () => {
    // The Enviria panel comes and goes, so it carries the same handle the
    // chat bar does, turned on its side.
    const markup = sidebarMarkup("enviria", signedIn);
    expect(markup).toContain("h-16 w-5");
    expect(markup).toContain('aria-label="Toggle sidebar"');
  });

  it("gives the classic layout no handle and no collapse trigger", () => {
    // Its panel is fixed: a handle that moved nothing would be a control
    // that lies, and a trigger would be a door to a room that never moves.
    const markup = sidebarMarkup("default", signedIn);
    expect(markup).not.toContain("h-16 w-5");
    expect(markup).not.toContain('data-sidebar="trigger"');
  });
});

describe("the classic layout's data sub-menu", () => {
  it("keeps its own rows — the classic layout's way into the data pages", () => {
    // The Enviria layout has no sub-menu, so its dashboard carries the door to
    // the import page. The classic layout keeps the sub-menu it has always
    // had: a second door to the same page would be one door too many.
    const markup = sidebarMarkup("default", signedIn, "data");

    expect(count(markup, ">Data<")).toBe(2);
    expect(markup).toContain(">Import Data<");
  });
});
