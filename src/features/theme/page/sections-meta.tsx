import type { ReactNode } from "react";
import {
  IoColorPaletteOutline,
  IoTextOutline,
  IoGridOutline,
  IoAppsOutline,
} from "react-icons/io5";
import { MdOutlineBrandingWatermark } from "react-icons/md";
import { GiAbstract053 } from "react-icons/gi";

// ─── Section types ─────────────────────────────────────────────────────────────

export type Section = "whiteLabel" | "colors" | "typography" | "layout" | "components" | "blob";

export const SECTIONS_META: { key: Section; fallback: string; icon: ReactNode }[] = [
  { key: "whiteLabel", fallback: "Logo & name", icon: <MdOutlineBrandingWatermark /> },
  { key: "colors", fallback: "Color Palette", icon: <IoColorPaletteOutline /> },
  { key: "typography", fallback: "Typography", icon: <IoTextOutline /> },
  { key: "layout", fallback: "Layout & Spacing", icon: <IoGridOutline /> },
  { key: "components", fallback: "Components", icon: <IoAppsOutline /> },
  { key: "blob", fallback: "Blob / 3D", icon: <GiAbstract053 /> },
];

export const SECTION_I18N_KEY: Record<Section, string> = {
  whiteLabel: "settings.theme.sections.whiteLabel",
  colors: "settings.theme.sections.colors",
  typography: "settings.theme.sections.typography",
  layout: "settings.theme.sections.layout",
  components: "settings.theme.sections.components",
  blob: "settings.theme.sections.blob",
};
