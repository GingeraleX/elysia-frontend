import type { TenantTheme } from "@/app/types/theme";
import { DEFAULT_GLOBE_SETTINGS } from "@/app/components/threejs/globeConfig";

export const DEFAULT_THEME: TenantTheme = {
  uuid: "default",
  tenant_id: "",
  name: "Enviria Default",
  is_default: true,
  whiteLabel: {
    brandName: null,
    logoUrl: null,
    faviconUrl: null,
    loginTagline: null,
    supportEmail: null,
    primaryDomain: null,
    showPoweredBy: true,
    showGithubLink: true,
    docsUrl: null,
  },
  colors: {
    mode: "dark",
    // These hex values match the HSL defaults in globals.css:
    // --accent: 151 46% 51%   → #4db878
    // --highlight: 202 54% 59% → #58a8d6
    // --background: 0 0% 9%   → #171717
    // --background_alt: 0 0% 14% → #242424
    // --error: 353 49% 44%    → #a8323a
    // --border: 0 0% 31%      → #4f4f4f
    brand: "#4db878",
    brandForeground: "#0a0a0a",
    surface: "#171717",
    surfaceMuted: "#242424",
    accent: "#58a8d6",
    accentForeground: "#ffffff",
    destructive: "#a8323a",
    warning: "#e67e22",
    border: "#4f4f4f",
    textPrimary: null,
    textSecondary: null,
    advancedOverrides: null,
    blobSyncFromPalette: true,
    lightPalette: {
      brand: "#2d7a50",
      brandForeground: "#ffffff",
      surface: "#f9fafb",
      surfaceMuted: "#f0f4f1",
      accent: "#2980b9",
      accentForeground: "#ffffff",
      destructive: "#c0392b",
      warning: "#d97706",
      border: "#d1d5db",
      textPrimary: "#111827",
      textSecondary: "#6b7280",
      advancedOverrides: null,
    },
  },
  typography: {
    fontFamily: "geist",
    customFontUrl: null,
    customFontFamily: null,
    baseFontSizePx: 14,
    headingScaleRatio: 1.25,
    monoFontFamily: "geist-mono",
    customMonoFontUrl: null,
    customMonoFontFamily: null,
  },
  layout: {
    borderRadiusBase: 6,
    spacingDensity: "default",
    sidebarVariant: "default",
    sidebarCollapsedByDefault: false,
    layoutPreset: "default",
  },
  components: {
    buttonRoundness: "rounded",
    cardStyle: "flat",
    cardElevationIntensity: 50,
    chatBubbleStyle: "flat",
    tableRowDensity: "default",
    animationsEnabled: true,
    reducedMotion: false,
    showBlobInSidebar: false,
    showBlobOnLogin: true,
    showBlobInBackground: false,
    showBlobInChat: false,
  },
  blob: {
    ...DEFAULT_GLOBE_SETTINGS,
    colorSource: "palette",
    visibility: "sidebar",
    size: "md",
    interactiveOnHover: true,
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

