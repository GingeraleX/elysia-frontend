// Theme System Types — shared across frontend and backend (mirrored in themeService.ts)

import type { GlobeSettings } from "@/features/threejs/globe-config";

export interface WhiteLabelConfig {
  brandName: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  loginTagline: string | null;
  supportEmail: string | null;
  primaryDomain: string | null;
  /** Show "Powered by …" footer entry. Defaults to true. */
  showPoweredBy: boolean;
  /** Text of the "Powered by …" entry. null = "Powered by {brand}". */
  poweredByText: string | null;
  /** Logo of the "Powered by …" entry. null = the tenant logo. */
  poweredByLogoUrl: string | null;
  /** Show GitHub link in sidebar footer. Defaults to true. */
  showGithubLink: boolean;
  /** Target of the GitHub entry. null = the upstream Elysia repository. */
  githubUrl: string | null;
  /** Show Documentation link in sidebar footer. Defaults to true. */
  showDocumentation: boolean;
  /** Custom documentation URL. null = use the default Elysia docs URL. */
  docsUrl: string | null;
}

/**
 * Optional overrides for CSS variables that are normally auto-derived.
 * null = auto-computed from the base palette.
 */
export interface PaletteAdvancedOverrides {
  /** Card/panel/elevated surface bg (--foreground). Auto: surface lightness +8% dark / -6% light */
  foreground: string | null;
  /** Input / deeper-elevated bg (--foreground_alt). Auto: surface lightness +10% dark / -4% light */
  foregroundAlt: string | null;
  /** Accent hover background (--background_accent). Auto: brand lightness shift */
  backgroundAccent: string | null;
  /** Error hover background (--background_error). Auto: destructive lightness shift */
  backgroundError: string | null;
}

/** Shared color tokens for a single mode palette */
export interface PaletteTokens {
  brand: string;
  brandForeground: string;
  surface: string;
  surfaceMuted: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  /** Warning / caution indicator color. null = auto-derived (warm amber fallback). */
  warning: string | null;
  border: string;
  /** Primary body text color. null = auto-derived from mode. */
  textPrimary: string | null;
  /** Secondary / muted text color. null = auto-derived from mode. */
  textSecondary: string | null;
  /** Optional overrides for auto-derived CSS variables. null = fully automatic. */
  advancedOverrides?: PaletteAdvancedOverrides | null;
}

export interface ColorPalette extends PaletteTokens {
  mode: "light" | "dark";
  blobSyncFromPalette: boolean;
  /** Separate palette used when mode is "light". null = use dark palette for both. */
  lightPalette: PaletteTokens | null;
}

export interface TypographyConfig {
  fontFamily: "system" | "inter" | "space-grotesk" | "manrope" | "instrument-serif" | "custom";
  customFontUrl: string | null;
  /** Font-family name to apply when fontFamily === "custom" (e.g. "Raleway") */
  customFontFamily: string | null;
  baseFontSizePx: number;
  headingScaleRatio: number;
  monoFontFamily: "system" | "jetbrains-mono" | "fira-code" | "custom";
  customMonoFontUrl: string | null;
  /** Font-family name to apply when monoFontFamily === "custom" */
  customMonoFontFamily: string | null;
  /** Sidebar display sizes, in px. The row label itself stays rem-based so
   *  Base Font Size keeps scaling it; these two dial the display sizes that
   *  Base Font Size alone cannot reach. Row spacing lives in LayoutConfig. */
  sidebarEyebrowSizePx: number;
  sidebarBrandSizePx: number;
}

export interface LayoutConfig {
  borderRadiusBase: number;
  spacingDensity: "compact" | "default" | "comfortable";
  sidebarVariant: "default" | "floating" | "inset";
  sidebarCollapsedByDefault: boolean;
  /** Overall layout preset — "default" is the classic look, "enviria" is the cinematic violet theme from reference_frontend. */
  layoutPreset: "default" | "enviria";
  /** Expanded sidebar width in px — deliberately not rem, so widening the
   *  sidebar never depends on the base font size. Both presets consume it. */
  sidebarWidthPx: number;
  /** The space between the sidebar rows, px, in both presets. The rows keep
   *  their own height; this is the gap that separates them. */
  sidebarRowSpacingPx: number;
}

/**
 * The elevation intensity that reproduces the application's original shadow.
 *
 * The slider speaks in 0–100 because that is a number a reader can judge, and
 * the stylesheet multiplies its shadow lengths by the intensity divided by
 * this number: 50 is the look the application has always had, 0 is flat and
 * 100 is twice as deep.
 */
export const CARD_ELEVATION_DEFAULT = 50;

/**
 * The bounds of the relief a neumorphic surface shows.
 *
 * The slider is bipolar on purpose: a neumorphic surface is either carved out
 * of the page or pressed into it, so the sign is the direction of the relief
 * and the magnitude is how far it goes. Zero is the flat surface between the
 * two. The stylesheet needs the two apart — the shadow offsets follow the
 * sign, while the blur only follows the size, because a blur cannot be
 * negative.
 */
export const CARD_RELIEF_MIN = -10;
export const CARD_RELIEF_MAX = 10;

/**
 * The relief a theme carries before anyone moves the slider.
 *
 * Not the middle of the scale: a neumorphic surface at zero is flat, and a
 * tenant who picks the style should see what the style is. Six is far enough
 * out to read as a relief and near enough to the middle to stay quiet.
 */
export const CARD_RELIEF_DEFAULT = 6;

export interface ComponentsConfig {
  buttonRoundness: "sharp" | "rounded" | "pill";
  cardStyle: "flat" | "elevated" | "outlined" | "soft";
  /** The depth of the drop shadow the elevated style draws, 0–100. */
  cardElevationIntensity: number;
  /** The relief the neumorphic style draws, -10 pressed in to +10 raised. */
  cardReliefIntensity: number;
  chatBubbleStyle: "flat" | "elevated" | "outlined";
  tableRowDensity: "compact" | "default" | "comfortable";
  animationsEnabled: boolean;
  reducedMotion: boolean;
  showBlobInSidebar: boolean;
  showBlobOnLogin: boolean;
  /** Subtle semi-transparent blob rendered behind the entire app shell (all pages). */
  showBlobInBackground: boolean;
  /** Large centred blob shown in the chat empty state (before first message). */
  showBlobInChat: boolean;
}

export interface BlobConfig extends GlobeSettings {
  colorSource: "palette" | "custom";
  visibility: "sidebar" | "login" | "background" | "none";
  size: "sm" | "md" | "lg" | "full";
  interactiveOnHover: boolean;
}

export interface TenantTheme {
  uuid: string;
  tenant_id: string;
  name: string;
  is_default: boolean;
  whiteLabel: WhiteLabelConfig;
  colors: ColorPalette;
  typography: TypographyConfig;
  layout: LayoutConfig;
  components: ComponentsConfig;
  blob: BlobConfig;
  created_at: string;
  updated_at: string;
}

/** Partial theme used for create/update payloads — omits server-managed fields */
export type TenantThemePayload = Omit<
  TenantTheme,
  "uuid" | "tenant_id" | "created_at" | "updated_at"
>;
