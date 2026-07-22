/**
 * The components editor's switches and choices.
 *
 * Six of the ten component settings are on/off, and their keys are drawn from
 * `ComponentsConfig` — so removing one of those booleans from the theme type is
 * a compile error here rather than a switch that edits a field nobody reads.
 */

import type { ComponentsConfig } from "@/domain/theme";
import { CARD_RELIEF_MAX, CARD_RELIEF_MIN } from "@/domain/theme";
import type { SelectOption } from "./options";

export type ComponentToggleKey = Extract<
  keyof ComponentsConfig,
  | "animationsEnabled"
  | "reducedMotion"
  | "showBlobInSidebar"
  | "showBlobOnLogin"
  | "showBlobInBackground"
  | "showBlobInChat"
>;

export type ComponentToggleField = {
  key: ComponentToggleKey;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
};

export const COMPONENT_TOGGLE_FIELDS: ComponentToggleField[] = [
  {
    key: "animationsEnabled",
    titleKey: "settings.theme.comp.animations",
    titleFallback: "Animations",
    descKey: "settings.theme.comp.animationsDesc",
    descFallback: "Enable UI motion and transitions",
  },
  {
    key: "reducedMotion",
    titleKey: "settings.theme.comp.reduceMotion",
    titleFallback: "Reduce Motion",
    descKey: "settings.theme.comp.reduceMotionDesc",
    descFallback: "Accessibility override — minimize movement",
  },
  {
    key: "showBlobInSidebar",
    titleKey: "settings.theme.comp.blobSidebar",
    titleFallback: "Blob in Sidebar",
    descKey: "settings.theme.comp.blobSidebarDesc",
    descFallback: "3D sphere widget in the sidebar footer",
  },
  {
    key: "showBlobOnLogin",
    titleKey: "settings.theme.comp.blobLogin",
    titleFallback: "Blob on Login page",
    descKey: "settings.theme.comp.blobLoginDesc",
    descFallback: "Full-screen blob backdrop on the login/landing page",
  },
  {
    key: "showBlobInBackground",
    titleKey: "settings.theme.comp.blobBackground",
    titleFallback: "App-wide Ambient Blob",
    descKey: "settings.theme.comp.blobBackgroundDesc",
    descFallback: "Very subtle blob at 20% opacity layered behind every page of the app shell",
  },
  {
    key: "showBlobInChat",
    titleKey: "settings.theme.comp.blobChat",
    titleFallback: "Chat Empty-State Blob",
    descKey: "settings.theme.comp.blobChatDesc",
    descFallback: "Large centred blob shown in the chat area before the first message is sent",
  },
];

/** Corner shape applied to every button. */
export const BUTTON_ROUNDNESS_OPTIONS: SelectOption<ComponentsConfig["buttonRoundness"]>[] = [
  {
    value: "sharp",
    labelKey: "settings.theme.comp.opt.sharp",
    labelFallback: "Sharp",
  },
  {
    value: "rounded",
    labelKey: "settings.theme.comp.opt.rounded",
    labelFallback: "Rounded",
  },
  { value: "pill", labelKey: "settings.theme.comp.opt.pill", labelFallback: "Pill" },
];

/** Visual treatment of card surfaces. */
export const CARD_STYLE_OPTIONS: SelectOption<ComponentsConfig["cardStyle"]>[] = [
  { value: "flat", labelKey: "settings.theme.comp.opt.flat", labelFallback: "Flat" },
  { value: "elevated", labelKey: "settings.theme.comp.opt.elevated", labelFallback: "Elevated" },
  { value: "outlined", labelKey: "settings.theme.comp.opt.outlined", labelFallback: "Outlined" },
  { value: "soft", labelKey: "settings.theme.comp.opt.soft", labelFallback: "Soft" },
];

/**
 * Shadow depth for elevated cards, 0–100 in fifths. The editor only shows this
 * row when the card style is `elevated`; before that, the theme's value stands.
 */
export const CARD_ELEVATION_RANGE = { min: 0, max: 100, step: 5 } as const;

/**
 * The relief of the neumorphic style, -10 to +10 in ones.
 *
 * Bipolar on purpose: the middle of the scale is the flat surface, the left
 * half presses the surface into the page and the right half carves it out.
 */
export const CARD_RELIEF_RANGE = {
  min: CARD_RELIEF_MIN,
  max: CARD_RELIEF_MAX,
  step: 1,
} as const;
