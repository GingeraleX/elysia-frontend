/**
 * The layout editor's choices: two named presets, three densities, and the
 * radius range.
 *
 * The preset picker is the one control that changes the whole shell, so its copy
 * and its glyph live together here rather than inline in the button markup.
 *
 * Named `layout-options` on purpose: Next reads any `layout.*` under `app/` as a
 * route layout and fails the production build when the file has no default
 * export. Same reason as `sections/layout-section.tsx`.
 */

import type { LayoutConfig } from "@/domain/theme";

export type LayoutPresetOption = {
  value: LayoutConfig["layoutPreset"];
  labelKey: string;
  labelFallback: string;
  descKey: string;
  descFallback: string;
  /** A glyph, not an icon: two options do not justify a library import. */
  icon: string;
};

export const LAYOUT_PRESETS: LayoutPresetOption[] = [
  {
    value: "default",
    labelKey: "settings.theme.lay.opt.layoutDefault",
    labelFallback: "Classic",
    descKey: "settings.theme.lay.opt.layoutDefaultDesc",
    descFallback: "Clean minimal layout with blob backdrop",
    icon: "\u25A1",
  },
  {
    value: "enviria",
    labelKey: "settings.theme.lay.opt.layoutEnviria",
    labelFallback: "Enviria",
    descKey: "settings.theme.lay.opt.layoutEnviriaDesc",
    descFallback: "Cinematic violet gradients, glass sidebar, atmospheric grid",
    icon: "\u2728",
  },
];

export type DensityOption = {
  value: LayoutConfig["spacingDensity"];
  labelKey: string;
  labelFallback: string;
};

export const SPACING_DENSITIES: DensityOption[] = [
  { value: "compact", labelKey: "settings.theme.lay.opt.compact", labelFallback: "Compact" },
  { value: "default", labelKey: "settings.theme.lay.opt.default", labelFallback: "Default" },
  {
    value: "comfortable",
    labelKey: "settings.theme.lay.opt.comfortable",
    labelFallback: "Comfortable",
  },
];

/** Corner radius on cards and inputs: 0–16px, whole pixels. */
export const BORDER_RADIUS_RANGE = { min: 0, max: 16, step: 1 } as const;

/** Expanded sidebar width: 200–400px, in 4px steps. Px, not rem — the width
 *  must stay independent of the base font size. */
export const SIDEBAR_WIDTH_RANGE = { min: 200, max: 400, step: 4 } as const;

/** The space between the sidebar rows, px, in both presets. */
export const SIDEBAR_ROW_SPACING_RANGE = { min: 0, max: 16, step: 1 } as const;
