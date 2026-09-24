/**
 * The typography editor's choices and the ranges its two sliders span.
 *
 * The ranges matter twice: the `<input type="range">` and the editable number
 * beside it must agree, or the typed value can land outside what the slider can
 * show. They are one object per control here so the pair cannot drift, and the
 * tests assert the defaults sit inside them.
 */

import type { TypographyConfig } from "@/domain/theme";
import type { SelectOption } from "./options";

export const FONT_OPTIONS: SelectOption<TypographyConfig["fontFamily"]>[] = [
  { value: "system", labelKey: "settings.theme.typo.opt.system", labelFallback: "System" },
  { value: "inter", labelKey: "settings.theme.typo.opt.inter", labelFallback: "Inter" },
  {
    value: "space-grotesk",
    labelKey: "settings.theme.typo.opt.spaceGrotesk",
    labelFallback: "Space Grotesk",
  },
  { value: "manrope", labelKey: "settings.theme.typo.opt.manrope", labelFallback: "Manrope" },
  {
    value: "instrument-serif",
    labelKey: "settings.theme.typo.opt.instrumentSerif",
    labelFallback: "Instrument Serif",
  },
  { value: "custom", labelKey: "settings.theme.typo.opt.custom", labelFallback: "Custom" },
];

export const MONO_FONT_OPTIONS: SelectOption<TypographyConfig["monoFontFamily"]>[] = [
  { value: "system", labelKey: "settings.theme.typo.opt.system", labelFallback: "System" },
  {
    value: "jetbrains-mono",
    labelKey: "settings.theme.typo.opt.jetbrainsMono",
    labelFallback: "JetBrains Mono",
  },
  { value: "fira-code", labelKey: "settings.theme.typo.opt.firaCode", labelFallback: "Fira Code" },
  { value: "custom", labelKey: "settings.theme.typo.opt.custom", labelFallback: "Custom" },
];

/** Body text: 12–20px, whole pixels only. */
export const BASE_FONT_SIZE_RANGE = { min: 12, max: 20, step: 1 } as const;

/** Ratio between heading levels: 1.10×–1.50×, in twentieths. */
export const HEADING_SCALE_RANGE = { min: 1.1, max: 1.5, step: 0.05 } as const;

/** Sidebar group-title (eyebrow) size, px. */
export const SIDEBAR_EYEBROW_RANGE = { min: 8, max: 16, step: 1 } as const;

/** Sidebar brand wordmark size, px. */
export const SIDEBAR_BRAND_RANGE = { min: 14, max: 36, step: 1 } as const;
