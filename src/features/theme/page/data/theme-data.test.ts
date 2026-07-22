/**
 * theme-data.test.ts — the tables the theme editor renders.
 *
 * Every row in the editor is a triple: a key into the theme type, a translation
 * key, and an English fallback. The type keeps the key honest, but nothing keeps
 * the *coverage* honest — drop a color token from the row table and the editor
 * silently stops offering it, with no error anywhere. These tests hold the
 * tables against the live default theme, so "the editor shows every token" and
 * "every switch has a row" are facts rather than a habit.
 */

import { describe, expect, it } from "bun:test";
import { DEFAULT_BRAND_NAME } from "@/domain/config/brand";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { PaletteTokens } from "@/domain/theme";
import {
  ADVANCED_OVERRIDE_FIELDS,
  COLOR_MODES,
  DARK_TOKEN_FIELDS,
  LIGHT_TOKEN_FIELDS,
  TEXT_TOKEN_FIELDS,
  TOKEN_ORDER,
} from "./color-tokens";
import { WHITE_LABEL_TEXT_FIELDS, WHITE_LABEL_TOGGLE_FIELDS } from "./white-label";
import {
  BASE_FONT_SIZE_RANGE,
  FONT_OPTIONS,
  HEADING_SCALE_RANGE,
  MONO_FONT_OPTIONS,
  SIDEBAR_BRAND_RANGE,
  SIDEBAR_EYEBROW_RANGE,
} from "./typography";
import {
  BORDER_RADIUS_RANGE,
  LAYOUT_PRESETS,
  SIDEBAR_ROW_SPACING_RANGE,
  SIDEBAR_WIDTH_RANGE,
  SPACING_DENSITIES,
} from "./layout-options";
import {
  BUTTON_ROUNDNESS_OPTIONS,
  CARD_ELEVATION_RANGE,
  CARD_RELIEF_RANGE,
  CARD_STYLE_OPTIONS,
  COMPONENT_TOGGLE_FIELDS,
} from "./components";
import { CARD_ELEVATION_DEFAULT, CARD_RELIEF_DEFAULT } from "@/domain/theme";

/** Keys of a theme section, as the live default carries them. */
const keysOf = (value: object): string[] => Object.keys(value);

/** True when `value` sits on the control's step grid. */
function onStep(value: number, range: { min: number; step: number }): boolean {
  const steps = (value - range.min) / range.step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

/** The default theme's light palette, which the light-mode rows edit. */
function lightPalette(): PaletteTokens {
  const light = DEFAULT_THEME.colors.lightPalette;
  if (!light) throw new Error("DEFAULT_THEME must ship a light palette");
  return light;
}

const i18nKeys = [
  ...DARK_TOKEN_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
  ...LIGHT_TOKEN_FIELDS.map((field) => field.descKey),
  ...TEXT_TOKEN_FIELDS.map((field) => field.descKey),
  ...ADVANCED_OVERRIDE_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
  ...WHITE_LABEL_TEXT_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
  ...WHITE_LABEL_TOGGLE_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
  ...FONT_OPTIONS.map((option) => option.labelKey),
  ...MONO_FONT_OPTIONS.map((option) => option.labelKey),
  ...LAYOUT_PRESETS.flatMap((option) => [option.labelKey, option.descKey]),
  ...SPACING_DENSITIES.map((option) => option.labelKey),
  ...COMPONENT_TOGGLE_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
  ...BUTTON_ROUNDNESS_OPTIONS.map((option) => option.labelKey),
  ...CARD_STYLE_OPTIONS.map((option) => option.labelKey),
];

describe("palette rows", () => {
  it("lists the nine shared tokens in the order the editor renders them", () => {
    expect(TOKEN_ORDER).toEqual([
      "brand",
      "brandForeground",
      "accent",
      "accentForeground",
      "surface",
      "surfaceMuted",
      "destructive",
      "warning",
      "border",
    ]);
  });

  it("gives the dark palette one row per token, in order", () => {
    expect(DARK_TOKEN_FIELDS.map((field) => field.key)).toEqual([...TOKEN_ORDER]);
  });

  it("gives the light palette the same tokens in the same order", () => {
    // A light row and its dark counterpart must line up, because the two tabs
    // are read side by side.
    expect(LIGHT_TOKEN_FIELDS.map((field) => field.key)).toEqual(
      DARK_TOKEN_FIELDS.map((f) => f.key),
    );
  });

  it("covers every color the default theme carries", () => {
    const covered = [
      ...TOKEN_ORDER,
      ...TEXT_TOKEN_FIELDS.map((field) => field.key),
      "advancedOverrides",
    ];
    expect([...covered].sort()).toEqual(keysOf(lightPalette()).sort());
  });

  it("describes the light rows under the light namespace", () => {
    for (const field of LIGHT_TOKEN_FIELDS) {
      expect(field.descKey.startsWith("settings.theme.col.light.")).toBe(true);
    }
  });

  it("offers the two auto-derived text colors", () => {
    expect(TEXT_TOKEN_FIELDS.map((field) => field.key)).toEqual(["textPrimary", "textSecondary"]);
    for (const field of TEXT_TOKEN_FIELDS) {
      // The preview differs per mode, so the light copy must not repeat the dark.
      expect(field.descFallbackLight).not.toBe(field.descFallback);
      expect(field.auto.dark).not.toBe(field.auto.light);
    }
  });

  it("offers exactly the four advanced overrides", () => {
    expect(ADVANCED_OVERRIDE_FIELDS.map((field) => field.key)).toEqual([
      "foreground",
      "foregroundAlt",
      "backgroundAccent",
      "backgroundError",
    ]);
  });

  it("only offers the two modes the palette stores", () => {
    expect([...COLOR_MODES]).toEqual(["dark", "light"]);
    expect(COLOR_MODES).toContain(DEFAULT_THEME.colors.mode);
  });
});

describe("white label rows", () => {
  it("covers every string field with a text row or an asset control", () => {
    // The three URL fields are upload controls, not text rows; everything else
    // in WhiteLabelConfig must be reachable from this page.
    const assetKeys = ["logoUrl", "faviconUrl", "poweredByLogoUrl"];
    const covered = [
      ...WHITE_LABEL_TEXT_FIELDS.map((field) => field.key),
      ...WHITE_LABEL_TOGGLE_FIELDS.map((field) => field.key),
      ...assetKeys,
    ];
    expect([...covered].sort()).toEqual(keysOf(DEFAULT_THEME.whiteLabel).sort());
  });

  it("offers the three footer switches", () => {
    expect(WHITE_LABEL_TOGGLE_FIELDS.map((field) => field.key)).toEqual([
      "showDocumentation",
      "showGithubLink",
      "showPoweredBy",
    ]);
  });

  it("names the brand the field replaces", () => {
    const brandName = WHITE_LABEL_TEXT_FIELDS.find((field) => field.key === "brandName");
    expect(brandName?.descFallback).toContain(DEFAULT_BRAND_NAME);
  });
});

describe("selection controls", () => {
  it("offers every font family the typography config accepts", () => {
    expect(FONT_OPTIONS.map((option) => option.value)).toEqual([
      "system",
      "inter",
      "space-grotesk",
      "manrope",
      "instrument-serif",
      "custom",
    ]);
    expect(MONO_FONT_OPTIONS.map((option) => option.value)).toEqual([
      "system",
      "jetbrains-mono",
      "fira-code",
      "custom",
    ]);
  });

  it("preselects the default theme's fonts", () => {
    expect(FONT_OPTIONS.map((option) => option.value)).toContain(
      DEFAULT_THEME.typography.fontFamily,
    );
    expect(MONO_FONT_OPTIONS.map((option) => option.value)).toContain(
      DEFAULT_THEME.typography.monoFontFamily,
    );
  });

  it("offers every layout preset and density", () => {
    expect(LAYOUT_PRESETS.map((option) => option.value)).toEqual(["default", "enviria"]);
    expect(SPACING_DENSITIES.map((option) => option.value)).toEqual([
      "compact",
      "default",
      "comfortable",
    ]);
  });

  it("gives each layout preset a distinct glyph", () => {
    expect(new Set(LAYOUT_PRESETS.map((option) => option.icon)).size).toBe(LAYOUT_PRESETS.length);
  });

  it("offers every button roundness and card style", () => {
    expect(BUTTON_ROUNDNESS_OPTIONS.map((option) => option.value)).toEqual([
      "sharp",
      "rounded",
      "pill",
    ]);
    expect(CARD_STYLE_OPTIONS.map((option) => option.value)).toEqual([
      "flat",
      "elevated",
      "outlined",
      "soft",
    ]);
  });

  it("preselects the default theme's shape", () => {
    expect(BUTTON_ROUNDNESS_OPTIONS.map((option) => option.value)).toContain(
      DEFAULT_THEME.components.buttonRoundness,
    );
    expect(CARD_STYLE_OPTIONS.map((option) => option.value)).toContain(
      DEFAULT_THEME.components.cardStyle,
    );
  });
});

describe("component switches", () => {
  it("has a row for every boolean in the components config", () => {
    const booleans = Object.entries(DEFAULT_THEME.components)
      .filter(([, value]) => typeof value === "boolean")
      .map(([key]) => key);
    // Widened to `string[]` on purpose: `Object.entries` yields string keys, and
    // the assertion is about the membership of two sets, not about the union.
    const declared: string[] = COMPONENT_TOGGLE_FIELDS.map((field) => field.key);
    expect(declared.sort()).toEqual(booleans.sort());
  });
});

describe("slider ranges", () => {
  const ranges = [
    ["base font size", BASE_FONT_SIZE_RANGE],
    ["heading scale", HEADING_SCALE_RANGE],
    ["sidebar width", SIDEBAR_WIDTH_RANGE],
    ["sidebar row spacing", SIDEBAR_ROW_SPACING_RANGE],
    ["sidebar eyebrow", SIDEBAR_EYEBROW_RANGE],
    ["sidebar brand", SIDEBAR_BRAND_RANGE],
    ["border radius", BORDER_RADIUS_RANGE],
    ["card elevation", CARD_ELEVATION_RANGE],
    ["card relief", CARD_RELIEF_RANGE],
  ] as const;

  it("are usable ranges", () => {
    for (const [label, range] of ranges) {
      expect(range.min, label).toBeLessThan(range.max);
      expect(range.step, label).toBeGreaterThan(0);
      // Both ends must sit on the step grid, or the slider snaps away from the
      // value its readout just accepted.
      expect(onStep(range.min, range), label).toBe(true);
      expect(onStep(range.max, range), label).toBe(true);
    }
  });

  it("holds the default theme's values inside their ranges", () => {
    const { typography, layout, components } = DEFAULT_THEME;
    expect(typography.baseFontSizePx).toBeGreaterThanOrEqual(BASE_FONT_SIZE_RANGE.min);
    expect(typography.baseFontSizePx).toBeLessThanOrEqual(BASE_FONT_SIZE_RANGE.max);
    expect(onStep(typography.baseFontSizePx, BASE_FONT_SIZE_RANGE)).toBe(true);

    expect(typography.headingScaleRatio).toBeGreaterThanOrEqual(HEADING_SCALE_RANGE.min);
    expect(typography.headingScaleRatio).toBeLessThanOrEqual(HEADING_SCALE_RANGE.max);
    expect(onStep(typography.headingScaleRatio, HEADING_SCALE_RANGE)).toBe(true);

    expect(layout.sidebarWidthPx).toBeGreaterThanOrEqual(SIDEBAR_WIDTH_RANGE.min);
    expect(layout.sidebarWidthPx).toBeLessThanOrEqual(SIDEBAR_WIDTH_RANGE.max);
    expect(onStep(layout.sidebarWidthPx, SIDEBAR_WIDTH_RANGE)).toBe(true);

    expect(layout.sidebarRowSpacingPx).toBeGreaterThanOrEqual(SIDEBAR_ROW_SPACING_RANGE.min);
    expect(layout.sidebarRowSpacingPx).toBeLessThanOrEqual(SIDEBAR_ROW_SPACING_RANGE.max);
    expect(onStep(layout.sidebarRowSpacingPx, SIDEBAR_ROW_SPACING_RANGE)).toBe(true);

    expect(typography.sidebarEyebrowSizePx).toBeGreaterThanOrEqual(SIDEBAR_EYEBROW_RANGE.min);
    expect(typography.sidebarEyebrowSizePx).toBeLessThanOrEqual(SIDEBAR_EYEBROW_RANGE.max);
    expect(onStep(typography.sidebarEyebrowSizePx, SIDEBAR_EYEBROW_RANGE)).toBe(true);

    expect(typography.sidebarBrandSizePx).toBeGreaterThanOrEqual(SIDEBAR_BRAND_RANGE.min);
    expect(typography.sidebarBrandSizePx).toBeLessThanOrEqual(SIDEBAR_BRAND_RANGE.max);
    expect(onStep(typography.sidebarBrandSizePx, SIDEBAR_BRAND_RANGE)).toBe(true);

    expect(layout.borderRadiusBase).toBeGreaterThanOrEqual(BORDER_RADIUS_RANGE.min);
    expect(layout.borderRadiusBase).toBeLessThanOrEqual(BORDER_RADIUS_RANGE.max);
    expect(onStep(layout.borderRadiusBase, BORDER_RADIUS_RANGE)).toBe(true);

    expect(components.cardElevationIntensity).toBeGreaterThanOrEqual(CARD_ELEVATION_RANGE.min);
    expect(components.cardElevationIntensity).toBeLessThanOrEqual(CARD_ELEVATION_RANGE.max);
    expect(onStep(components.cardElevationIntensity, CARD_ELEVATION_RANGE)).toBe(true);

    expect(components.cardReliefIntensity).toBeGreaterThanOrEqual(CARD_RELIEF_RANGE.min);
    expect(components.cardReliefIntensity).toBeLessThanOrEqual(CARD_RELIEF_RANGE.max);
    expect(onStep(components.cardReliefIntensity, CARD_RELIEF_RANGE)).toBe(true);
  });

  it("starts the elevation slider inside its own range", () => {
    expect(CARD_ELEVATION_DEFAULT).toBeGreaterThanOrEqual(CARD_ELEVATION_RANGE.min);
    expect(CARD_ELEVATION_DEFAULT).toBeLessThanOrEqual(CARD_ELEVATION_RANGE.max);
    expect(onStep(CARD_ELEVATION_DEFAULT, CARD_ELEVATION_RANGE)).toBe(true);
  });

  it("starts the relief slider inside its own range", () => {
    expect(CARD_RELIEF_DEFAULT).toBeGreaterThanOrEqual(CARD_RELIEF_RANGE.min);
    expect(CARD_RELIEF_DEFAULT).toBeLessThanOrEqual(CARD_RELIEF_RANGE.max);
    expect(onStep(CARD_RELIEF_DEFAULT, CARD_RELIEF_RANGE)).toBe(true);
  });

  it("puts the middle of the relief scale at zero", () => {
    // The slider is bipolar: the flat surface sits in the middle, so the two
    // halves of the scale are the same distance from it.
    expect(-CARD_RELIEF_RANGE.min).toBe(CARD_RELIEF_RANGE.max);
    expect(CARD_RELIEF_RANGE.min).toBeLessThan(0);
  });
});

describe("copy", () => {
  it("namespaces every translation key under the settings tree", () => {
    for (const key of i18nKeys) {
      expect(key.startsWith("settings.theme.")).toBe(true);
    }
  });

  // Rows that share copy on purpose: a light-palette row reuses its dark
  // counterpart's label, and both font selects offer "System". Duplicates
  // *within* a group are the ones that mean a paste forgot its suffix.
  const copyGroups: Record<string, string[]> = {
    "dark tokens": DARK_TOKEN_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
    "light tokens": LIGHT_TOKEN_FIELDS.map((field) => field.descKey),
    "text tokens": TEXT_TOKEN_FIELDS.map((field) => field.descKey),
    advanced: ADVANCED_OVERRIDE_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
    "white label text": WHITE_LABEL_TEXT_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
    "white label switches": WHITE_LABEL_TOGGLE_FIELDS.flatMap((field) => [
      field.titleKey,
      field.descKey,
    ]),
    fonts: FONT_OPTIONS.map((option) => option.labelKey),
    "mono fonts": MONO_FONT_OPTIONS.map((option) => option.labelKey),
    "layout presets": LAYOUT_PRESETS.flatMap((option) => [option.labelKey, option.descKey]),
    densities: SPACING_DENSITIES.map((option) => option.labelKey),
    switches: COMPONENT_TOGGLE_FIELDS.flatMap((field) => [field.titleKey, field.descKey]),
    roundness: BUTTON_ROUNDNESS_OPTIONS.map((option) => option.labelKey),
    "card styles": CARD_STYLE_OPTIONS.map((option) => option.labelKey),
  };

  it("asks for each key once per row group", () => {
    for (const [group, keys] of Object.entries(copyGroups)) {
      const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
      expect(duplicates, group).toEqual([]);
    }
  });

  it("carries English copy alongside every key", () => {
    const fallbacks = [
      ...DARK_TOKEN_FIELDS.flatMap((field) => [field.titleFallback, field.descFallback]),
      ...LIGHT_TOKEN_FIELDS.flatMap((field) => [field.titleFallback, field.descFallback]),
      ...TEXT_TOKEN_FIELDS.flatMap((field) => [field.labelFallback, field.descFallback]),
      ...ADVANCED_OVERRIDE_FIELDS.flatMap((field) => [
        field.titleFallback,
        field.descFallback.dark,
        field.descFallback.light,
      ]),
      ...WHITE_LABEL_TEXT_FIELDS.flatMap((field) => [field.titleFallback, field.descFallback]),
      ...WHITE_LABEL_TOGGLE_FIELDS.flatMap((field) => [field.titleFallback, field.descFallback]),
      ...FONT_OPTIONS.map((option) => option.labelFallback),
      ...MONO_FONT_OPTIONS.map((option) => option.labelFallback),
      ...LAYOUT_PRESETS.flatMap((option) => [option.labelFallback, option.descFallback]),
      ...SPACING_DENSITIES.map((option) => option.labelFallback),
      ...COMPONENT_TOGGLE_FIELDS.flatMap((field) => [field.titleFallback, field.descFallback]),
      ...BUTTON_ROUNDNESS_OPTIONS.map((option) => option.labelFallback),
      ...CARD_STYLE_OPTIONS.map((option) => option.labelFallback),
    ];
    for (const text of fallbacks) {
      expect(text.trim().length).toBeGreaterThan(0);
      // A fallback that is itself a dotted key means the row shows a key.
      expect(text.startsWith("settings.")).toBe(false);
    }
  });
});
