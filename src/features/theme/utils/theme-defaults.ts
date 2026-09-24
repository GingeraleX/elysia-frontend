import type { TenantTheme } from "@/domain/theme";
import { CARD_RELIEF_DEFAULT } from "@/domain/theme";
import { DEFAULT_GLOBE_SETTINGS } from "@/features/threejs/globe-config";

/**
 * The theme a tenant has before it saves one of its own — and, for an
 * unauthenticated visitor, the only theme there is (no JWT means no tenant to
 * read a row from). It therefore carries the Enviria identity rather than a
 * neutral palette, so a fresh deployment, a restored snapshot or a failed
 * theme fetch already lands on brand.
 *
 * This is the single source of truth for that palette: the "Enviria" built-in
 * preset in themePresets.ts is derived from it, so tuning the brand here moves
 * the packaged default and the preset together.
 */
export const DEFAULT_THEME: TenantTheme = {
  uuid: "default",
  tenant_id: "",
  name: "Enviria",
  is_default: true,
  whiteLabel: {
    brandName: "Enviria",
    logoUrl: "/preset-logos/Enviria.svg",
    faviconUrl: "/preset-logos/Enviria.svg",
    loginTagline: "Intelligence that grows with your data.",
    supportEmail: null,
    primaryDomain: null,
    showPoweredBy: true,
    poweredByText: null,
    poweredByLogoUrl: null,
    showGithubLink: false,
    githubUrl: null,
    showDocumentation: true,
    docsUrl: null,
  },
  colors: {
    mode: "dark",
    // Enviria green/blue from the logo. globals.css carries the same values as
    // HSL so the first paint of the landing page matches this object.
    brand: "#4DB878",
    brandForeground: "#0A0A0A",
    surface: "#121212",
    surfaceMuted: "#1E1E24",
    accent: "#58A8D6",
    accentForeground: "#0A0A0A",
    destructive: "#EF4444",
    warning: "#F59E0B",
    border: "#333338",
    textPrimary: "#F9FAFB",
    textSecondary: "#9CA3AF",
    advancedOverrides: null,
    blobSyncFromPalette: true,
    // Light palette — deeper emerald/azure for contrast on white
    lightPalette: {
      brand: "#159653",
      brandForeground: "#FFFFFF",
      surface: "#FFFFFF",
      surfaceMuted: "#F4F5F7",
      accent: "#2B81B6",
      accentForeground: "#FFFFFF",
      destructive: "#DC2626",
      warning: "#D97706",
      border: "#E5E7EB",
      textPrimary: "#111827",
      textSecondary: "#4B5563",
      advancedOverrides: null,
    },
  },
  typography: {
    fontFamily: "space-grotesk",
    customFontUrl: null,
    customFontFamily: null,
    baseFontSizePx: 14,
    headingScaleRatio: 1.25,
    monoFontFamily: "jetbrains-mono",
    customMonoFontUrl: null,
    customMonoFontFamily: null,
    sidebarEyebrowSizePx: 10,
    sidebarBrandSizePx: 20,
  },
  layout: {
    borderRadiusBase: 6,
    spacingDensity: "default",
    sidebarVariant: "default",
    sidebarCollapsedByDefault: false,
    // The packaged default IS the Enviria preset: the house shell, at the width
    // the house style was drawn at. A tenant that never saved a theme renders
    // this, so "the default" and "the Enviria preset" are the same object and
    // there is no second palette to drift away from.
    layoutPreset: "enviria",
    sidebarWidthPx: 240,
    sidebarRowSpacingPx: 4,
  },
  components: {
    buttonRoundness: "rounded",
    cardStyle: "flat",
    cardElevationIntensity: 50,
    cardReliefIntensity: CARD_RELIEF_DEFAULT,
    chatBubbleStyle: "flat",
    tableRowDensity: "default",
    animationsEnabled: true,
    reducedMotion: false,
    showBlobInSidebar: false,
    showBlobOnLogin: true,
    showBlobInBackground: false,
    showBlobInChat: true,
  },
  blob: {
    // Tessellation, the two shading switches, antialiasing, the pixel-ratio cap
    // and the frame pacing all come from DEFAULT_GLOBE_SETTINGS: every preset in
    // themePresets.ts spreads the same object, so one edit there moves the
    // packaged default and all seven presets together.
    ...DEFAULT_GLOBE_SETTINGS,
    colorSource: "palette",
    visibility: "sidebar",
    size: "md",
    interactiveOnHover: true,
    distortionStrength: 0.25,
  },
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

/**
 * Single canonical localStorage key for a user's explicit dark/light choice.
 * Every surface that flips the mode (landing toggle, profile cycle) writes here
 * through ThemeContext.setColorMode, and ThemeContext reads it on load, so the
 * choice stays in sync across the landing, the app shell and the login panel.
 */
export const USER_COLOR_MODE_KEY = "enviria.colorMode";

/**
 * Read the user's explicit color-mode choice, or null when they have never
 * picked one. When null, callers fall back to the theme's Default Color Mode
 * (the value authored on the Theme page). The OS preference is deliberately
 * never consulted. SSR-safe: no localStorage on the server → null.
 */
export function readUserColorMode(): "light" | "dark" | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const stored = localStorage.getItem(USER_COLOR_MODE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

/** Record a user's explicit dark/light choice (the single synced source). */
export function writeUserColorMode(mode: "light" | "dark"): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(USER_COLOR_MODE_KEY, mode);
  } catch {
    /* storage blocked — the choice still applies for this session */
  }
}
