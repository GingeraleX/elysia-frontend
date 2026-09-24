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
    // packaged default already carries the Enviria shell and its 240px sidebar,
    // so this preset and the default are the same theme under two names.
    name: DEFAULT_THEME.name,
    is_default: true,
    whiteLabel: DEFAULT_THEME.whiteLabel,
    colors: DEFAULT_THEME.colors,
    typography: DEFAULT_THEME.typography,
    layout: DEFAULT_THEME.layout,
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
      loginTagline: "Your AI Platform",
      supportEmail: null,
      primaryDomain: null,
      showPoweredBy: true,
      /* Upstream's own attribution row: the Weaviate logo beside the words
         "Powered by Weaviate" — the fork's default would read "Powered by
         Elysia", which is not what upstream shows. */
      poweredByText: "Powered by Weaviate",
      poweredByLogoUrl: "/weaviate-logo.svg",
      // Upstream's sidebar footer carries a Github row next to the
      // documentation one, so this preset shows it too.
      showGithubLink: true,
      githubUrl: null,
      showDocumentation: true,
      docsUrl: null,
    },
    colors: {
      /* Elysia's own palette, written out on purpose rather than spread from
         DEFAULT_THEME: the packaged default is now the Enviria identity, so
         inheriting it made this preset a second copy of the Enviria preset and
         silently deleted the upstream look.

         Every value below is upstream's own token, hex-written so that it
         converts back to the exact HSL triple upstream declares
         (upstream/elysia-frontend-main/app/globals.css, the `:root` block):
         --accent 151 46% 51%, --highlight 202 54% 59%, --background 0 0% 9%,
         --error 353 49% 44%, --warning 18 72% 49%. */
      mode: "dark",
      brand: "#48BB84", // --accent
      brandForeground: "#10932F", // --accent-foreground
      surface: "#171717", // --background
      surfaceMuted: "#242424", // --background_alt
      accent: "#5EA6CF", // --highlight
      accentForeground: "#FFFFFF",
      destructive: "#A73946", // --error
      warning: "#D75923", // --warning
      border: "#4F4F4F", // --border
      /* Upstream's own text colours, written out rather than left to the
         derivation: a null here does not survive the decoder — the decoder
         overlays onto the packaged default, and a default that already holds a
         colour keeps it when the incoming value is null. Upstream declares both
         as tokens of their own: --primary 0 0% 95% and --secondary 0 0% 50%. */
      textPrimary: "#f2f2f2", // --primary
      textSecondary: "#808080", // --secondary
      /* The four surfaces upstream declares as their own tokens, rather than
         the ones the derivation would reach: --foreground 0 0% 18%,
         --foreground_alt 0 0% 20%, --background_accent 151 52% 28% and
         --background_error 340 52% 25%. */
      advancedOverrides: {
        foreground: "#2E2E2E",
        foregroundAlt: "#333333",
        backgroundAccent: "#226D49",
        backgroundError: "#611F35",
      },
      blobSyncFromPalette: true,
      /* Upstream ships no light mode — its stylesheet declares `color-scheme:
         dark` and one palette. This is the light counterpart of the same hues,
         so a reader who flips the switch keeps the identity instead of a
         different product. */
      lightPalette: {
        brand: "#32865D", // the same 151° hue, dark enough to read on white
        brandForeground: "#FFFFFF",
        surface: "#FAFAFA",
        surfaceMuted: "#F0F0F0",
        accent: "#317BA5", // the same 202° hue
        accentForeground: "#FFFFFF",
        destructive: "#A73946",
        warning: "#D75923",
        border: "#DEDEDE",
        textPrimary: "#141414",
        textSecondary: "#5C5C5C",
        advancedOverrides: null,
      },
    },
    typography: {
      ...DEFAULT_THEME.typography,
      /* Upstream's body face is Space Grotesk (--font-text), which is the one
         the packaged default already asks for. */
      fontFamily: "space-grotesk",
      /* Upstream's root font size is the browser's own 16px, so every rem it
         writes is the size it means. */
      baseFontSizePx: 16,
      /* Upstream ships no mono face of its own: its code falls back to the
         platform's monospace, which is what the system stack is. */
      monoFontFamily: "system",
      /* Upstream's sidebar wordmark is `text-sm font-bold` — 14px. */
      sidebarBrandSizePx: 14,
    },
    layout: {
      ...DEFAULT_THEME.layout,
      /* Upstream's --radius is 0.5rem, and its root font size is 16px, so the
         radius is 8px here too. */
      borderRadiusBase: 8,
      /* Upstream's shell is the classic one: a fixed sidebar beside the page. */
      layoutPreset: "default",
      /* Upstream's sidebar is 16rem wide — 256px. */
      sidebarWidthPx: 256,
    },
    components: {
      ...DEFAULT_THEME.components,
      /* Upstream's buttons are rounded-lg, which is its own radius. */
      buttonRoundness: "rounded",
      /* Upstream draws no shadows on its surfaces. */
      cardStyle: "flat",
      chatBubbleStyle: "flat",
      /* Upstream's empty chat carries the sphere behind the welcome text. */
      showBlobInChat: true,
      showBlobInSidebar: false,
      showBlobInBackground: false,
    },
    blob: {
      ...DEFAULT_GLOBE_SETTINGS,
      colorSource: "palette",
      /* The chat's own switch owns the sphere; this field is not read by the
         shell, and the preset shows no blob in the sidebar. */
      visibility: "none",
      size: "md",
      interactiveOnHover: true,
      /* Upstream's own globe settings: a distortion of 0.3 and a displacement
         of 0.15, which the packaged defaults already carry. */
      distortionStrength: 0.3,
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
    layout: {
      ...DEFAULT_THEME.layout,
      // The classic shell, pinned: the packaged default is the Enviria house
      // style, and a stock preset that merely inherits it would change shape
      // without anyone choosing to.
      layoutPreset: "default",
      sidebarWidthPx: 256,
    },
    components: {
      ...DEFAULT_THEME.components,
      /* The house style carries the blob in the empty chat; this stock look
         does not, so the switch is pinned rather than inherited. */
      showBlobInChat: false,
    },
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
      // The classic shell, pinned: the packaged default is the Enviria house
      // style, and a stock preset that merely inherits it would change shape
      // without anyone choosing to.
      layoutPreset: "default",
      sidebarWidthPx: 256,
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "sharp",
      cardStyle: "outlined",
      showBlobInChat: false,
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
      // The classic shell, pinned: the packaged default is the Enviria house
      // style, and a stock preset that merely inherits it would change shape
      // without anyone choosing to.
      layoutPreset: "default",
      sidebarWidthPx: 256,
    },
    components: {
      ...DEFAULT_THEME.components,
      buttonRoundness: "pill",
      cardStyle: "elevated",
      showBlobInChat: false,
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
      sidebarWidthPx: 256,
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
