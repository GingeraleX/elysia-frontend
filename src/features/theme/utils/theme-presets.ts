import type { TenantTheme } from "@/domain/theme";
import { DEFAULT_THEME } from "./theme-defaults";
import { DEFAULT_GLOBE_SETTINGS } from "@/features/threejs/globe-config";
import { DEFAULT_BRAND_NAME } from "@/domain/config/brand";

/** Built-in read-only presets. Each preset now carries both a dark palette (main tokens) and a light palette. */
export const BUILT_IN_PRESETS: Omit<
  TenantTheme,
  "uuid" | "tenant_id" | "created_at" | "updated_at"
>[] = [
  {
    // Derived from the packaged default so there is exactly one Enviria palette:
    // whatever DEFAULT_THEME says is what a fresh install renders AND what this
    // preset re-applies. Tuning brand colours only ever needs one edit. The
    // preset additionally switches the shell to the Enviria layout and tightens
    // the sidebar to 240px, the proportion the house style was designed at.
    name: DEFAULT_THEME.name,
    is_default: true,
    whiteLabel: DEFAULT_THEME.whiteLabel,
    colors: DEFAULT_THEME.colors,
    typography: DEFAULT_THEME.typography,
    layout: { ...DEFAULT_THEME.layout, layoutPreset: "enviria", sidebarWidthPx: 240 },
    components: DEFAULT_THEME.components,
    blob: DEFAULT_THEME.blob,
  },
  {
    name: "Elysia",
    is_default: false,
    whiteLabel: {
      brandName: "Elysia",
      logoUrl: "/preset-logos/elysia.svg",
      faviconUrl: "/preset-logos/elysia.svg",
      loginTagline: "Private AI Studio",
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
      /* Elysia's own palette, written out on purpose rather than spread from
         DEFAULT_THEME: the packaged default is now the Enviria identity, so
         inheriting it made this preset a second copy of the Enviria preset and
         silently deleted the upstream look. These are the values Weaviate's app
         shipped with (globals.css before the rebrand — --accent 151 46% 51%,
         --highlight 202 54% 59%, --background 0 0% 9%, --error 353 49% 44%),
         and textPrimary/textSecondary stay null so the greys come from the
         stylesheet instead of a hard-coded hex. */
      mode: "dark",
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
      // Light palette — softer greens on white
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
    typography: DEFAULT_THEME.typography,
    layout: DEFAULT_THEME.layout,
    components: DEFAULT_THEME.components,
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      visibility: "sidebar",
      size: "md",
      interactiveOnHover: true,
      distortionStrength: 0.2,
    },
  },
  {
    name: "Midnight",
    is_default: false,
    whiteLabel: {
      brandName: "Nexus",
      logoUrl: "/preset-logos/midnight.svg",
      faviconUrl: "/preset-logos/midnight.svg",
      loginTagline: "Beyond the horizon of data.",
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
      // Dark palette — deep purple
      mode: "dark",
      brand: "#a78bfa",
      brandForeground: "#0a0a0a",
      surface: "#0f0e17",
      surfaceMuted: "#1e1b4b",
      accent: "#7c3aed",
      accentForeground: "#ffffff",
      destructive: "#f43f5e",
      warning: "#f59e0b",
      border: "#312e81",
      textPrimary: null,
      textSecondary: null,
      blobSyncFromPalette: true,
      // Light palette — lavender / soft purple
      lightPalette: {
        brand: "#7c3aed",
        brandForeground: "#ffffff",
        surface: "#faf5ff",
        surfaceMuted: "#ede9fe",
        accent: "#5b21b6",
        accentForeground: "#ffffff",
        destructive: "#e11d48",
        warning: "#d97706",
        border: "#ddd6fe",
        textPrimary: "#1e1b4b",
        textSecondary: "#6d28d9",
      },
    },
    typography: DEFAULT_THEME.typography,
    layout: DEFAULT_THEME.layout,
    components: DEFAULT_THEME.components,
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      visibility: "sidebar",
      size: "md",
      interactiveOnHover: true,
      timeFrequency: 0.15,
      distortionStrength: 0.2,
    },
  },
  {
    name: "Corporate",
    is_default: false,
    whiteLabel: {
      brandName: "Meridian",
      logoUrl: "/preset-logos/corporate.svg",
      faviconUrl: "/preset-logos/corporate.svg",
      loginTagline: "Enterprise intelligence, refined.",
      supportEmail: null,
      primaryDomain: null,
      showPoweredBy: false,
      poweredByText: null,
      poweredByLogoUrl: null,
      showGithubLink: false,
      githubUrl: null,
      showDocumentation: true,
      docsUrl: null,
    },
    colors: {
      // Dark palette — navy / dark blue
      mode: "light",
      brand: "#3b82f6",
      brandForeground: "#ffffff",
      surface: "#0f172a",
      surfaceMuted: "#1e293b",
      accent: "#38bdf8",
      accentForeground: "#0f172a",
      destructive: "#f87171",
      warning: "#f59e0b",
      border: "#1e3a8a",
      textPrimary: null,
      textSecondary: null,
      blobSyncFromPalette: true,
      // Light palette — clean corporate blue on white
      lightPalette: {
        brand: "#2563eb",
        brandForeground: "#ffffff",
        surface: "#f8fafc",
        surfaceMuted: "#f1f5f9",
        accent: "#0ea5e9",
        accentForeground: "#ffffff",
        destructive: "#dc2626",
        warning: "#d97706",
        border: "#e2e8f0",
        textPrimary: "#0f172a",
        textSecondary: "#64748b",
      },
    },
    typography: {
      ...DEFAULT_THEME.typography,
      fontFamily: "inter",
    },
    layout: {
      ...DEFAULT_THEME.layout,
      borderRadiusBase: 4,
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "sharp",
      cardStyle: "outlined",
    },
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      visibility: "login",
      size: "sm",
      interactiveOnHover: false,
      distortionStrength: 0.1,
      timeFrequency: 0.15,
    },
  },
  {
    name: "Nature",
    is_default: false,
    whiteLabel: {
      brandName: "Verdant",
      logoUrl: "/preset-logos/nature.svg",
      faviconUrl: "/preset-logos/nature.svg",
      loginTagline: "Knowledge that grows with you.",
      supportEmail: null,
      primaryDomain: null,
      showPoweredBy: true,
      poweredByText: null,
      poweredByLogoUrl: null,
      showGithubLink: true,
      githubUrl: null,
      showDocumentation: true,
      docsUrl: null,
    },
    colors: {
      // Dark palette — deep forest green
      mode: "light",
      brand: "#4ade80",
      brandForeground: "#052e16",
      surface: "#0f1a0f",
      surfaceMuted: "#14290f",
      accent: "#fbbf24",
      accentForeground: "#1c1917",
      destructive: "#f87171",
      warning: "#f59e0b",
      border: "#14532d",
      textPrimary: null,
      textSecondary: null,
      blobSyncFromPalette: true,
      // Light palette — warm green / yellow on cream
      lightPalette: {
        brand: "#22c55e",
        brandForeground: "#ffffff",
        surface: "#fefce8",
        surfaceMuted: "#fef3c7",
        accent: "#f59e0b",
        accentForeground: "#0a0a0a",
        destructive: "#dc2626",
        warning: "#d97706",
        border: "#d1fae5",
        textPrimary: "#14532d",
        textSecondary: "#15803d",
      },
    },
    typography: DEFAULT_THEME.typography,
    layout: {
      ...DEFAULT_THEME.layout,
      borderRadiusBase: 10,
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "pill",
      cardStyle: "elevated",
    },
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      visibility: "sidebar",
      size: "md",
      interactiveOnHover: true,
      distortionStrength: 0.35,
    },
  },
  {
    name: "Minimal",
    is_default: false,
    whiteLabel: {
      brandName: "Mono",
      logoUrl: "/preset-logos/minimal.svg",
      faviconUrl: "/preset-logos/minimal.svg",
      loginTagline: "Less noise. More signal.",
      supportEmail: null,
      primaryDomain: null,
      showPoweredBy: false,
      poweredByText: null,
      poweredByLogoUrl: null,
      showGithubLink: false,
      githubUrl: null,
      showDocumentation: true,
      docsUrl: null,
    },
    colors: {
      // Dark palette — near-black monochrome
      mode: "dark",
      brand: "#e4e4e7",
      brandForeground: "#09090b",
      surface: "#09090b",
      surfaceMuted: "#18181b",
      accent: "#52525b",
      accentForeground: "#fafafa",
      destructive: "#f87171",
      warning: "#a1a1aa",
      border: "#27272a",
      textPrimary: null,
      textSecondary: null,
      blobSyncFromPalette: false,
      // Light palette — near-white monochrome
      lightPalette: {
        brand: "#18181b",
        brandForeground: "#fafafa",
        surface: "#fafafa",
        surfaceMuted: "#f4f4f5",
        accent: "#71717a",
        accentForeground: "#fafafa",
        destructive: "#dc2626",
        warning: "#71717a",
        border: "#e4e4e7",
        textPrimary: "#18181b",
        textSecondary: "#71717a",
      },
    },
    typography: {
      ...DEFAULT_THEME.typography,
      fontFamily: "system",
      monoFontFamily: "system",
    },
    layout: {
      ...DEFAULT_THEME.layout,
      spacingDensity: "compact",
      borderRadiusBase: 2,
      layoutPreset: "default",
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "sharp",
      cardStyle: "outlined",
      showBlobInSidebar: false,
      showBlobOnLogin: false,
      showBlobInBackground: false,
      showBlobInChat: false,
    },
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "custom",
      visibility: "none",
      size: "sm",
      interactiveOnHover: false,
    },
  },
  {
    // Named after its own tagline: the chip derived from DEFAULT_THEME above
    // owns the "Enviria" name, and preset names are the strip's React keys and
    // the lookup key of the whole preset model — they must stay unique.
    name: "Cinematic",
    is_default: false,
    whiteLabel: {
      // The house style is not a brand of its own, so it carries whatever this
      // deployment calls the product. The "Elysia" preset above is the
      // exception: its name, logo and favicon are one identity.
      brandName: DEFAULT_BRAND_NAME,
      logoUrl: "/preset-logos/midnight.svg",
      faviconUrl: "/preset-logos/midnight.svg",
      loginTagline: "Cinematic intelligence.",
      supportEmail: null,
      primaryDomain: null,
      showPoweredBy: false,
      poweredByText: null,
      poweredByLogoUrl: null,
      showGithubLink: false,
      githubUrl: null,
      showDocumentation: true,
      docsUrl: null,
    },
    colors: {
      // Dark palette — deep midnight ink, neutral-cool (matches reference_frontend globals.css)
      mode: "dark",
      brand: "#a855f7", // hsl(268 86% 70%) — vibrant violet
      brandForeground: "#0a0a0a",
      surface: "#0b0a10", // hsl(240 18% 5%) — deep midnight
      surfaceMuted: "#110f1c", // hsl(240 14% 8%) — slightly lighter
      accent: "#c084fc", // hsl(268 90% 78%) — lighter violet for text on brand
      accentForeground: "#ffffff",
      destructive: "#c0392b", // hsl(4 70% 62%)
      warning: "#f0a030", // hsl(32 95% 64%) — warm amber, matches reference
      border: "#2a2740", // hsl(240 10% 22%) — subtle border
      textPrimary: null, // auto → #f2f2f2
      textSecondary: null, // auto → #808080
      blobSyncFromPalette: true,
      // Light palette — soft lavender
      lightPalette: {
        brand: "#7c3aed",
        brandForeground: "#ffffff",
        surface: "#faf5ff",
        surfaceMuted: "#ede9fe",
        accent: "#5b21b6",
        accentForeground: "#ffffff",
        destructive: "#e11d48",
        warning: "#d97706",
        border: "#ddd6fe",
        textPrimary: "#1e1b4b",
        textSecondary: "#6d28d9",
      },
    },
    typography: {
      ...DEFAULT_THEME.typography,
      fontFamily: "inter",
      baseFontSizePx: 16,
    },
    layout: {
      ...DEFAULT_THEME.layout,
      borderRadiusBase: 12, // 0.75rem — matches reference --radius
      spacingDensity: "comfortable",
      sidebarVariant: "default",
      layoutPreset: "enviria",
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "rounded",
      cardStyle: "flat",
      cardElevationIntensity: 50,
      showBlobInSidebar: false,
      showBlobOnLogin: true,
      showBlobInBackground: false, // reference has NO background blob
      showBlobInChat: true, // reference shows blob behind welcome text
    },
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      visibility: "background",
      size: "lg",
      interactiveOnHover: true,
      timeFrequency: 0.12,
      distortionStrength: 0.25,
    },
  },
];

export const BUILT_IN_PRESET_NAMES = BUILT_IN_PRESETS.map((p) => p.name);
export default BUILT_IN_PRESETS;
