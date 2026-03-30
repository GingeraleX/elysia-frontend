/**
 * The typography editor's choices and the ranges its two sliders span.
 *
 * The ranges matter twice: the `<input type="range">` and the editable number
 * beside it must agree, or the typed value can land outside what the slider can
 * show. They are one object per control here so the pair cannot drift, and the
 * tests assert the defaults sit inside them.
 */

import type { TypographyConfig } from "@/app/types/theme";
import type { SelectOption } from "./options";

export const FONT_OPTIONS: SelectOption<TypographyConfig["fontFamily"]>[] = [
  { value: "system", labelKey: "settings.theme.typo.opt.system", labelFallback: "System" },
  { value: "inter", labelKey: "settings.theme.typo.opt.inter", labelFallback: "Inter" },
  { value: "geist", labelKey: "settings.theme.typo.opt.geist", labelFallback: "Geist" },
  { value: "custom", labelKey: "settings.theme.typo.opt.custom", labelFallback: "Custom" },
];

export const MONO_FONT_OPTIONS: SelectOption<TypographyConfig["monoFontFamily"]>[] = [
  { value: "system", labelKey: "settings.theme.typo.opt.system", labelFallback: "System" },
  {
    value: "geist-mono",
    labelKey: "settings.theme.typo.opt.geistMono",
    labelFallback: "Geist Mono",
  },
  { value: "fira-code", labelKey: "settings.theme.typo.opt.firaCode", labelFallback: "Fira Code" },
  { value: "custom", labelKey: "settings.theme.typo.opt.custom", labelFallback: "Custom" },
];

/** Body text: 12–20px, whole pixels only. */
export const BASE_FONT_SIZE_RANGE = { min: 12, max: 20, step: 1 } as const;

/** Ratio between heading levels: 1.10×–1.50×, in twentieths. */
export const HEADING_SCALE_RANGE = { min: 1.1, max: 1.5, step: 0.05 } as const;
