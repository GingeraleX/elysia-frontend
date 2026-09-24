/**
 * enviria-sidebar.test.tsx — the Enviria layout's sidebar rows.
 *
 * The workspace rows (Chat, Data) carry a bespoke style — icon tile,
 * 13px label, glow trace — while the sub-menus below them used to fall back to
 * the generic sidebar button, so one panel showed two row languages. These
 * assertions pin every Enviria section to the shared row. The classic layout
 * keeps its own headings and hover behaviour, but its rows now ride the same
 * type and spacing variables so the theme controls reach both presets.
 */

import { describe, expect, it, mock } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { ConversationContext, defaultConversationContext } from "@/contexts/conversation/context";
import { RouterContext } from "@/contexts/router-context";
import { AuthContext } from "@/contexts/auth-context";
import { ThemeContext } from "@/features/theme/theme-context";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { SavedTreeData } from "@/domain/payloads";
import { SidebarProvider } from "../ui/sidebar";
import SettingsSubMenu from "./settings-sub-menu";
import HomeSubMenu from "./home-sub-menu";
import { visibleSections } from "@/features/settings/sections";
import { readSource, withoutComments } from "../../../tests/support/source-scan";

void mock.module("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("section=profile"),
}));

type Preset = "default" | "enviria";

const themeValue = (preset: Preset): React.ContextType<typeof ThemeContext> => ({
  theme: { ...DEFAULT_THEME, layout: { ...DEFAULT_THEME.layout, layoutPreset: preset } },
  isLoading: false,
  updateSection: () => {},
  resetToTenantDefault: () => {},
  saveUserOverride: async () => {},
  clearUserOverride: () => {},
  setColorMode: () => {},
  hasUnsavedChanges: false,
});

const ownerAuth = {
  user: { role: "OWNER" },
  isLoading: false,
  isGuest: false,
  login: async () => {},
  register: async () => ({ pending: false, message: "" }),
  logout: () => {},
  continueAsGuest: () => {},
} as unknown as React.ContextType<typeof AuthContext>;

function settingsMarkup(preset: Preset): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <ThemeContext.Provider value={themeValue(preset)}>
        <AuthContext.Provider value={ownerAuth}>
          <RouterContext.Provider value={{ currentPage: "settings", changePage: () => {} }}>
            <SidebarProvider>
              <SettingsSubMenu />
            </SidebarProvider>
          </RouterContext.Provider>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </LocalizationProvider>,
  );
}

const tree = (title: string, updatedAt: string): SavedTreeData => ({
  title,
  last_update_time: updatedAt,
});

function homeMarkup(preset: Preset): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale="en">
      <ThemeContext.Provider value={themeValue(preset)}>
        <SidebarProvider>
          <ConversationContext.Provider
            value={{
              ...defaultConversationContext,
              conversationPreviews: {
                open: tree("Open", "2026-11-13T10:00:00.000Z"),
                shut: tree("Shut", "2026-11-12T10:00:00.000Z"),
              },
              currentConversation: "open",
              remainingConversations: 8,
            }}
          >
            <HomeSubMenu />
          </ConversationContext.Provider>
        </SidebarProvider>
      </ThemeContext.Provider>
    </LocalizationProvider>,
  );
}

const count = (markup: string, needle: string): number => markup.split(needle).length - 1;

describe("the Enviria sidebar's settings sub-menu", () => {
  it("renders every section through the shared workspace row", () => {
    const markup = settingsMarkup("enviria");
    // The owner sees every subpage, so the registry is the expected row count.
    const rows = visibleSections("OWNER").length;
    expect(count(markup, 'data-sidebar="menu-button"')).toBe(rows);
    expect(count(markup, "text-[0.9286rem]")).toBe(rows);
    expect(markup).toContain("h-[26px] w-[26px]");
    expect(markup).toContain("h-[14px] w-[14px]");
    expect(markup).not.toContain("h-10 text-sm");
  });

  it("heads each tier with the same eyebrow as Workspace", () => {
    const markup = settingsMarkup("enviria");
    expect(count(markup, 'class="eyebrow px-2 pb-2"')).toBe(3);
    expect(markup).toContain("Personal");
    expect(markup).toContain("Your company");
    expect(markup).toContain("Platform");
  });

  it("marks the open section in the DOM, not only in its colours", () => {
    const markup = settingsMarkup("enviria");
    expect(count(markup, 'data-active="true"')).toBe(1);
    const activeRow = markup.split("<button").find((chunk) => chunk.includes('data-active="true"'));
    expect(activeRow).toContain("Profile");
  });
});

describe("the classic sidebar's settings sub-menu", () => {
  it("scales its rows with the shared type, keeps its own headings", () => {
    const markup = settingsMarkup("default");
    expect(markup).toContain("min-h-10");
    expect(markup).toContain("text-[0.9286rem]");
    expect(markup).toContain("size-4");
    expect(markup).not.toContain('class="eyebrow');
  });

  it("separates its rows with the theme's spacing, not with their own padding", () => {
    // The row spacing is the gap between the rows: a row that grew with the
    // slider was the complaint, and the menu that holds them is where the
    // space belongs.
    const markup = settingsMarkup("default");
    expect(markup).toContain("gap-[var(--sidebar-row-gap,4px)]");
    expect(markup).not.toContain("--sidebar-row-pad");
  });
});

describe("the Enviria sidebar's conversation list", () => {
  it("renders conversations and the load-more row through the shared row", () => {
    const markup = homeMarkup("enviria");
    expect(count(markup, "text-[0.9286rem]")).toBe(3);
    // Only the load-more control keeps a tile; conversation entries are title-only.
    expect(count(markup, "h-[26px] w-[26px]")).toBe(1);
    expect(count(markup, "h-[14px] w-[14px]")).toBe(1);
    const convRow = markup.split("<button").find((chunk) => chunk.includes(">Open<"));
    expect(convRow).toBeDefined();
    expect(convRow).not.toContain("<svg");
    expect(count(markup, 'data-active="true"')).toBe(1);
    expect(markup).toContain("Load 8 more conversations");
  });

  it("hides the conversation actions until the row is hovered", () => {
    const markup = homeMarkup("enviria");
    expect(count(markup, "md:opacity-0")).toBe(2);
    expect(count(markup, "group-hover/menu-item:opacity-100")).toBe(2);
  });
});

describe("the classic sidebar's conversation list", () => {
  it("scales its rows with the shared type and spacing", () => {
    const markup = homeMarkup("default");
    expect(markup).toContain("min-h-10");
    expect(markup).toContain("text-[0.9286rem]");
    expect(markup).toContain("size-4");
    const convRow = markup.split("<button").find((chunk) => chunk.includes(">Open<"));
    expect(convRow).toBeDefined();
    expect(convRow).not.toContain("<svg");
  });

  it("keeps the conversation actions visible without hover", () => {
    const markup = homeMarkup("default");
    expect(markup).not.toContain("md:opacity-0");
  });
});

/**
 * Settings left the Enviria nav list: the profile card's gear is the way in
 * there, so a row for it would be a second door to the same room. The classic
 * layout is the opposite — its card carries no gear, so the row below Data is
 * the way in (see classic-sidebar.test.tsx).
 */
describe("the workspace nav list", () => {
  it("keeps the nav free of the retired Tools heading", () => {
    const code = withoutComments(readSource("src/components/navigation/sidebar-component.tsx"));
    expect(code).not.toContain('t("nav.tools")');
    expect(code).not.toContain("splitEnviriaColumns");
  });
});
