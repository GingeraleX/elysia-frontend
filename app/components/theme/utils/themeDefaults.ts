import type { TenantTheme } from "@/app/types/theme";
import { DEFAULT_GLOBE_SETTINGS } from "@/app/components/threejs/globeConfig";

export const DEFAULT_THEME: TenantTheme = {
  uuid: "default",
  tenant_id: "",
  name: "Elysia Default",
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

