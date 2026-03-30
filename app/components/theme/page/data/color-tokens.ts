/**
 * The palette editor's row definitions.
 *
 * A theme stores eleven base tokens, but the editor shows them as three groups:
 * the shared dark palette, the optional light-palette overrides, and the two
 * text colors that are auto-derived unless the tenant overrides them. On top of
 * those sit the four advanced overrides, which exist only when a tenant needs a
 * value the derivation gets wrong.
 *
 * Every `key` is a property of the palette type it edits, so a renamed token is
 * a compile error rather than a row that silently does nothing. The auto values
 * are previews: what the derivation would produce, shown as the placeholder.
 */

import type { PaletteAdvancedOverrides, PaletteTokens } from "@/app/types/theme";

/** A token the editor reads and writes directly. */
export type TokenField = {
  key: keyof PaletteTokens;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
};

const TOKEN_KEYS = [
  "brand",
  "brandForeground",
  "accent",
  "accentForeground",
  "surface",
  "surfaceMuted",
  "destructive",
  "warning",
  "border",
] as const satisfies readonly (keyof PaletteTokens)[];

/** The order the editor renders the palette in — asserted by the tests. */
export const TOKEN_ORDER: readonly (keyof PaletteTokens)[] = TOKEN_KEYS;

/** The dark palette — what the tenant's own mode is built from. */
export const DARK_TOKEN_FIELDS: TokenField[] = [
  {
    key: "brand",
    titleKey: "settings.theme.col.brand",
    titleFallback: "Brand",
    descKey: "settings.theme.col.brandDesc",
    descFallback: "Primary brand color → --accent (buttons, highlights)",
  },
  {
    key: "brandForeground",
    titleKey: "settings.theme.col.brandForeground",
    titleFallback: "Brand Foreground",
    descKey: "settings.theme.col.brandForegroundDesc",
    descFallback: "Text/icon color ON brand surfaces → --accent-foreground",
  },
  {
    key: "accent",
    titleKey: "settings.theme.col.accent",
    titleFallback: "Accent",
    descKey: "settings.theme.col.accentDesc",
    descFallback: "Secondary highlight → --highlight",
  },
  {
    key: "accentForeground",
    titleKey: "settings.theme.col.accentForeground",
    titleFallback: "Accent Foreground",
    descKey: "settings.theme.col.accentForegroundDesc",
    descFallback: "Text/icon color ON accent surfaces → --highlight-foreground",
  },
  {
    key: "surface",
    titleKey: "settings.theme.col.surface",
    titleFallback: "Surface",
    descKey: "settings.theme.col.surfaceDesc",
    descFallback: "Page background → --background  (panels auto-derive --foreground from this)",
  },
  {
    key: "surfaceMuted",
    titleKey: "settings.theme.col.surfaceMuted",
    titleFallback: "Surface Muted",
    descKey: "settings.theme.col.surfaceMutedDesc",
    descFallback: "Sidebar / panel background → --background_alt",
  },
  {
    key: "destructive",
    titleKey: "settings.theme.col.destructive",
    titleFallback: "Destructive",
    descKey: "settings.theme.col.destructiveDesc",
    descFallback: "Error / delete actions → --error, --destructive",
  },
  {
    key: "warning",
    titleKey: "settings.theme.col.warning",
    titleFallback: "Warning",
    descKey: "settings.theme.col.warningDesc",
    descFallback: "Caution / warning indicators → --warning",
  },
  {
    key: "border",
    titleKey: "settings.theme.col.border",
    titleFallback: "Border",
    descKey: "settings.theme.col.borderDesc",
    descFallback: "Default border color → --border",
  },
];

/** The light palette — same tokens, overrides on top of the dark values. */
export const LIGHT_TOKEN_FIELDS: TokenField[] = [
  {
    key: "brand",
    titleKey: "settings.theme.col.brand",
    titleFallback: "Brand",
    descKey: "settings.theme.col.light.brandDesc",
    descFallback: "Primary brand color in light mode",
  },
  {
    key: "brandForeground",
    titleKey: "settings.theme.col.brandForeground",
    titleFallback: "Brand Foreground",
    descKey: "settings.theme.col.light.brandForegroundDesc",
    descFallback: "Text/icon color ON brand surfaces (light mode)",
  },
  {
    key: "accent",
    titleKey: "settings.theme.col.accent",
    titleFallback: "Accent",
    descKey: "settings.theme.col.light.accentDesc",
    descFallback: "Secondary highlight in light mode",
  },
  {
    key: "accentForeground",
    titleKey: "settings.theme.col.accentForeground",
    titleFallback: "Accent Foreground",
    descKey: "settings.theme.col.light.accentForegroundDesc",
    descFallback: "Text/icon color ON accent surfaces (light mode)",
  },
  {
    key: "surface",
    titleKey: "settings.theme.col.surface",
    titleFallback: "Surface",
    descKey: "settings.theme.col.light.surfaceDesc",
    descFallback: "Page background in light mode",
  },
  {
    key: "surfaceMuted",
    titleKey: "settings.theme.col.surfaceMuted",
    titleFallback: "Surface Muted",
    descKey: "settings.theme.col.light.surfaceMutedDesc",
    descFallback: "Panel/sidebar bg in light mode",
  },
  {
    key: "destructive",
    titleKey: "settings.theme.col.destructive",
    titleFallback: "Destructive",
    descKey: "settings.theme.col.light.destructiveDesc",
    descFallback: "Error/delete in light mode",
  },
  {
    key: "warning",
    titleKey: "settings.theme.col.warning",
    titleFallback: "Warning",
    descKey: "settings.theme.col.light.warningDesc",
    descFallback: "Warning indicators in light mode",
  },
  {
    key: "border",
    titleKey: "settings.theme.col.border",
    titleFallback: "Border",
    descKey: "settings.theme.col.light.borderDesc",
    descFallback: "Default border in light mode",
  },
];

/**
 * Auto-derived text colors. Both are `null` by default, so the row shows the
 * derivation's value as a placeholder and clears back to it.
 */
export type TextTokenField = {
  key: "textPrimary" | "textSecondary";
  labelFallback: string;
  descKey: string;
  descFallback: string;
  descFallbackLight: string;
  auto: { dark: string; light: string };
};

export const TEXT_TOKEN_FIELDS: TextTokenField[] = [
  {
    key: "textPrimary",
    labelFallback: "Text Primary",
    descKey: "settings.theme.col.textPrimaryDesc",
    descFallback: "Main body text → --primary",
    descFallbackLight: "Main body text (light mode)",
    auto: { dark: "#f2f2f2", light: "#141414" },
  },
  {
    key: "textSecondary",
    labelFallback: "Text Secondary",
    descKey: "settings.theme.col.textSecondaryDesc",
    descFallback: "Muted/hint text → --secondary",
    descFallbackLight: "Muted/hint text (light mode)",
    auto: { dark: "#808080", light: "#5c5c5c" },
  },
];

/**
 * The four derived variables a tenant can pin by hand. The descriptions name the
 * lightness shift the derivation applies, so they differ per mode; the preview
 * hex is what that shift produces on the default palette.
 */
export type AdvancedOverrideField = {
  key: keyof PaletteAdvancedOverrides;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: { dark: string; light: string };
  auto: { dark: string; light: string };
};

export const ADVANCED_OVERRIDE_FIELDS: AdvancedOverrideField[] = [
  {
    key: "foreground",
    titleKey: "settings.theme.col.adv.foreground",
    titleFallback: "Card / Panel Background",
    descKey: "settings.theme.col.adv.foregroundDesc",
    descFallback: {
      dark: "--foreground — elevated surface bg; auto: surface lightness +8%",
      light: "--foreground — elevated surface bg; auto: surface lightness -6%",
    },
    auto: { dark: "#262626", light: "#e8ece9" },
  },
  {
    key: "foregroundAlt",
    titleKey: "settings.theme.col.adv.foregroundAlt",
    titleFallback: "Input / Deep Panel Background",
    descKey: "settings.theme.col.adv.foregroundAltDesc",
    descFallback: {
      dark: "--foreground_alt — deeper elevated bg (inputs); auto: surface lightness +10%",
      light: "--foreground_alt — deeper elevated bg (inputs); auto: surface lightness -4%",
    },
    auto: { dark: "#2e2e2e", light: "#e0e4e1" },
  },
  {
    key: "backgroundAccent",
    titleKey: "settings.theme.col.adv.backgroundAccent",
    titleFallback: "Accent Hover Background",
    descKey: "settings.theme.col.adv.backgroundAccentDesc",
    descFallback: {
      dark: "--background_accent — tinted hover bg derived from Brand",
      light: "--background_accent — tinted hover bg derived from Brand",
    },
    auto: { dark: "#1a3a28", light: "#d4f0e0" },
  },
  {
    key: "backgroundError",
    titleKey: "settings.theme.col.adv.backgroundError",
    titleFallback: "Error Hover Background",
    descKey: "settings.theme.col.adv.backgroundErrorDesc",
    descFallback: {
      dark: "--background_error — tinted hover bg derived from Destructive",
      light: "--background_error — tinted hover bg derived from Destructive",
    },
    auto: { dark: "#3a1a1c", light: "#f5d5d7" },
  },
];

/** The two modes the palette editor switches between. */
export const COLOR_MODES = ["dark", "light"] as const;
