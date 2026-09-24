import type { TenantTheme, TypographyConfig, LayoutConfig, ComponentsConfig } from "@/domain/theme";
import { CARD_ELEVATION_DEFAULT, CARD_RELIEF_MAX, CARD_RELIEF_MIN } from "@/domain/theme";

// ── Hex → HSL ─────────────────────────────────────────────────────────────────

export function hexToHsl(hex: string): string {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  if (h.length !== 6) return "0 0% 50%";

  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let s = 0;
  let hDeg = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        hDeg = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        hDeg = ((b - r) / d + 2) / 6;
        break;
      default:
        hDeg = ((r - g) / d + 4) / 6;
    }
  }

  return `${Math.round(hDeg * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Shift the lightness of an HSL string by `delta` percentage points.
 * Used to derive --foreground / --foreground_alt from --background without
 * requiring an explicit user-controlled token.
 */
function shiftLightness(hsl: string, delta: number): string {
  const parts = hsl.match(/^(\d+)\s+(\d+)%\s+(\d+)%$/);
  if (!parts) return hsl;
  const [, h, s, l] = parts.map(Number);
  // Three capture groups and a digit-only pattern: a miss here means the regex
  // and the destructuring drifted apart, so leave the colour as it came in.
  if (h === undefined || s === undefined || l === undefined) return hsl;
  const newL = Math.min(100, Math.max(0, l + delta));
  return `${h} ${s}% ${newL}%`;
}

// ── Font helpers ──────────────────────────────────────────────────────────────

const FONT_STACKS: Record<string, string | null> = {
  system: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  inter: "'Inter', system-ui, sans-serif",
  // null → the next/font face already loaded in layout.tsx (Space Grotesk).
  "space-grotesk": null,
  // The other two next/font faces, borrowed as body text by reference so the
  // injector never hardcodes a family Next already ships.
  manrope: "var(--font-heading)",
  "instrument-serif": "var(--font-display)",
  custom: null, // applied separately via customFontFamily
};

const FONT_GOOGLE_URLS: Record<string, string> = {
  inter:
    "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300..700;1,14..32,300..700&display=swap",
};

const MONO_STACKS: Record<string, string | null> = {
  system:
    "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  "jetbrains-mono": null, // null → the next/font JetBrains Mono from layout.tsx
  "fira-code": "'Fira Code', ui-monospace, Menlo, monospace",
  custom: null,
};

const MONO_GOOGLE_URLS: Record<string, string> = {
  "fira-code":
    "https://fonts.googleapis.com/css2?family=Fira+Code:wght@300;400;500;600;700&display=swap",
};

function ensureFontLink(id: string, href: string): void {
  let el = document.getElementById(id) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.id = id;
    el.rel = "stylesheet";
    document.head.appendChild(el);
  }
  if (el.href !== href) el.href = href;
}

function removeFontLink(id: string): void {
  document.getElementById(id)?.remove();
}

// ── Typography ─────────────────────────────────────────────────────────────────

function applyTypography(typo: TypographyConfig): void {
  const body = document.body;
  const root = document.documentElement;

  // The live --font-text / --font-mono on <body> are the single source of truth
  // for EVERY layout, Enviria included: body text, portaled dropdowns, selects
  // and popovers all inherit them. A family that maps to null (space-grotesk /
  // jetbrains-mono) removes the override so the next/font default from layout.tsx
  // cascades instead. Manrope / Instrument Serif borrow the other next/font faces
  // by reference, so Typography never hardcodes a family Next already ships and
  // never rewrites the layout's own --font-display heading face.
  // ─ Text font ─
  if (typo.fontFamily === "custom" && typo.customFontUrl) {
    ensureFontLink("theme-font-text-custom", typo.customFontUrl);
    removeFontLink("theme-font-text-google");
    const family = typo.customFontFamily?.trim();
    body.style.setProperty("--font-text", family ? `'${family}', sans-serif` : "sans-serif");
  } else {
    removeFontLink("theme-font-text-custom");
    const googleUrl = FONT_GOOGLE_URLS[typo.fontFamily];
    if (googleUrl) {
      ensureFontLink("theme-font-text-google", googleUrl);
    } else {
      removeFontLink("theme-font-text-google");
    }
    const stack = FONT_STACKS[typo.fontFamily];
    if (typeof stack === "string") {
      body.style.setProperty("--font-text", stack);
    } else {
      body.style.removeProperty("--font-text"); // revert to the next/font default
    }
  }

  // ─ Mono font ─
  if (typo.monoFontFamily === "custom" && typo.customMonoFontUrl) {
    ensureFontLink("theme-font-mono-custom", typo.customMonoFontUrl);
    removeFontLink("theme-font-mono-google");
    const family = typo.customMonoFontFamily?.trim();
    body.style.setProperty("--font-mono", family ? `'${family}', monospace` : "monospace");
  } else {
    removeFontLink("theme-font-mono-custom");
    const googleUrl = MONO_GOOGLE_URLS[typo.monoFontFamily];
    if (googleUrl) {
      ensureFontLink("theme-font-mono-google", googleUrl);
    } else {
      removeFontLink("theme-font-mono-google");
    }
    const stack = MONO_STACKS[typo.monoFontFamily];
    if (typeof stack === "string") {
      body.style.setProperty("--font-mono", stack);
    } else {
      body.style.removeProperty("--font-mono");
    }
  }

  // ─ Base font size (scales all rem-based Tailwind text utilities)
  root.style.fontSize = `${typo.baseFontSizePx}px`;

  // ─ Heading scale CSS vars (used by globals.css rules below)
  const base = typo.baseFontSizePx;
  const r = typo.headingScaleRatio;
  root.style.setProperty("--h1-size", `${(base * Math.pow(r, 4)).toFixed(2)}px`);
  root.style.setProperty("--h2-size", `${(base * Math.pow(r, 3)).toFixed(2)}px`);
  root.style.setProperty("--h3-size", `${(base * Math.pow(r, 2)).toFixed(2)}px`);
  root.style.setProperty("--h4-size", `${(base * Math.pow(r, 1)).toFixed(2)}px`);
  root.style.setProperty("--h5-size", `${(base * Math.pow(r, 0)).toFixed(2)}px`);
  root.style.setProperty("--h6-size", `${(base * Math.pow(r, -1)).toFixed(2)}px`);

  // ─ Sidebar display sizes (px; both presets consume them) ─
  root.style.setProperty("--sidebar-eyebrow-size", `${typo.sidebarEyebrowSizePx}px`);
  root.style.setProperty("--sidebar-brand-size", `${typo.sidebarBrandSizePx}px`);
}

// ── Layout ────────────────────────────────────────────────────────────────────

export function applyLayout(layout: LayoutConfig, root: HTMLElement): void {
  // Border radius already handled by color section, but also here for completeness
  root.style.setProperty("--radius", `${layout.borderRadiusBase}px`);

  // Sidebar geometry — px on purpose: the width must not ride the base font
  // size, and both presets read the same two variables.
  root.style.setProperty("--sidebar-width-px", `${layout.sidebarWidthPx}px`);
  root.style.setProperty("--sidebar-row-gap", `${layout.sidebarRowSpacingPx}px`);

  // Spacing density — data attribute drives CSS vars in globals.css
  root.setAttribute("data-spacing", layout.spacingDensity);

  // Sidebar variant — consumed via CSS attribute selector in globals.css
  root.setAttribute("data-sidebar-variant", layout.sidebarVariant);

  // Layout preset — drives enviria layout CSS in globals.css
  root.setAttribute("data-layout-preset", layout.layoutPreset || "default");
}

// ── Components ────────────────────────────────────────────────────────────────

/**
 * The shadow factor an elevation intensity asks for.
 *
 * The stylesheet multiplies the lengths of its shadow by this factor, so 0
 * draws no shadow at all, the neutral intensity draws the shadow the
 * application has always had, and the top of the slider draws twice that.
 */
function cardElevationFactor(intensity: number): number {
  if (!Number.isFinite(intensity)) return 1;
  return Math.max(0, intensity) / CARD_ELEVATION_DEFAULT;
}

/**
 * The relief the neumorphic style draws, as the two factors the stylesheet
 * needs.
 *
 * The slider is bipolar, so the two halves of the relief cannot be read from
 * one number: the offsets follow the sign (a negative relief presses the
 * surface into the page and swaps the lit and the shaded edge) while the blur
 * follows only the size, because a blur cannot be negative.
 */
function cardReliefFactors(intensity: number): { signed: number; depth: number } {
  const clamped = Math.min(CARD_RELIEF_MAX, Math.max(CARD_RELIEF_MIN, intensity));
  const signed = Number.isFinite(clamped) ? clamped / CARD_RELIEF_MAX : 0;
  return { signed, depth: Math.abs(signed) };
}

/**
 * The CSS declarations the components section owns.
 *
 * Pure, so the theme's own tests can read what the browser would be told
 * without a browser to tell it: the elevation factor is the difference between
 * a slider that moves a shadow and one that only moves a number.
 */
export function componentCssVars(comp: ComponentsConfig): Record<string, string> {
  const btnRadius: Record<string, string> = {
    sharp: "0px",
    rounded: "var(--radius)",
    pill: "9999px",
  };
  const relief = cardReliefFactors(comp.cardReliefIntensity);
  return {
    "--btn-radius": btnRadius[comp.buttonRoundness] ?? "var(--radius)",
    "--card-elevation": `${cardElevationFactor(comp.cardElevationIntensity)}`,
    "--card-relief": `${relief.signed}`,
    "--card-relief-depth": `${relief.depth}`,
  };
}

export function applyComponents(comp: ComponentsConfig, root: HTMLElement): void {
  for (const [name, value] of Object.entries(componentCssVars(comp))) {
    root.style.setProperty(name, value);
  }

  // Card style — data attribute for CSS targeting
  root.setAttribute("data-card-style", comp.cardStyle);

  // Animations — class-based CSS overrides
  root.classList.toggle("no-animations", !comp.animationsEnabled);
  root.classList.toggle("reduced-motion", comp.reducedMotion);
}

// ── Main injector ─────────────────────────────────────────────────────────────

export function writeToCssVars(theme: TenantTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const { colors, layout } = theme;

  const set = (varName: string, hex: string) => root.style.setProperty(varName, hexToHsl(hex));
  const setRaw = (varName: string, val: string) => root.style.setProperty(varName, val);

  // Color mode — always a concrete "dark" | "light": either the user's explicit
  // choice (ThemeContext overlays it) or the theme's Default Color Mode. There
  // is no live "system" mode and the OS preference is never consulted.
  const resolvedMode = colors.mode;
  root.setAttribute("data-theme-mode", resolvedMode);

  // Use lightPalette when in light mode (if defined)
  const p = resolvedMode === "light" && colors.lightPalette ? colors.lightPalette : colors;

  const isLight = resolvedMode === "light";

  // ── Core palette vars ──────────────────────────────────────────────────────
  set("--accent", p.brand);
  set("--highlight", p.accent);
  set("--background", p.surface);
  set("--background_alt", p.surfaceMuted);
  set("--error", p.destructive);
  set("--warning", p.warning ?? (isLight ? "#b45309" : "#f0a030"));
  set("--border", p.border);

  // Text colors (auto-fallback based on mode)
  set("--primary", p.textPrimary ?? (isLight ? "#141414" : "#f2f2f2"));
  set("--secondary", p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080"));

  // ── Foreground / foreground_alt — derived from surface (or overridden) ───────
  const bgHsl = hexToHsl(p.surface);
  const shift = isLight ? -6 : 8;
  const ov = p.advancedOverrides;
  const fgHsl = ov?.foreground ? hexToHsl(ov.foreground) : shiftLightness(bgHsl, shift);
  const fgAltHsl = ov?.foregroundAlt
    ? hexToHsl(ov.foregroundAlt)
    : shiftLightness(bgHsl, shift + 2);
  setRaw("--foreground", fgHsl);
  setRaw("--foreground_alt", fgAltHsl);

  // ── The two ends of a relief — the neumorphic style's lit and shaded edges ──
  // A neumorphic surface is carved out of the page, so its lit edge and its
  // shaded edge have to be that page's own colour — a hardcoded black would
  // read as a hole in a dark theme and as dirt in a light one. A white page has
  // nothing above it, so the light theme leans on the sunk edge.
  setRaw("--surface-lift", shiftLightness(bgHsl, isLight ? 8 : 14));
  setRaw("--surface-sink", shiftLightness(bgHsl, isLight ? -14 : -7));

  // ── Foreground text on brand / accent surfaces ─────────────────────────────
  set("--accent-foreground", p.brandForeground);
  set("--highlight-foreground", p.accentForeground);

  // ── Derived accent backgrounds (for hover states, badges, etc.) ────────────
  const accentHsl = hexToHsl(p.brand);
  const errHsl = hexToHsl(p.destructive);
  setRaw(
    "--background_accent",
    ov?.backgroundAccent
      ? hexToHsl(ov.backgroundAccent)
      : shiftLightness(accentHsl, isLight ? 20 : -22),
  );
  setRaw(
    "--background_error",
    ov?.backgroundError ? hexToHsl(ov.backgroundError) : shiftLightness(errHsl, isLight ? 20 : -22),
  );
  const warnHsl = hexToHsl(p.warning ?? (isLight ? "#b45309" : "#f0a030"));
  setRaw("--background_warning", shiftLightness(warnHsl, isLight ? 20 : -22));

  // ── Shadcn compatibility vars ──────────────────────────────────────────────
  // These map shadcn's naming conventions to our palette so that ALL shadcn
  // components (Dialog, DropdownMenu, Popover, Select, etc.) respect the theme.
  setRaw("--card", fgHsl);
  setRaw("--card-foreground", hexToHsl(p.textPrimary ?? (isLight ? "#141414" : "#f2f2f2")));
  setRaw("--popover", fgHsl);
  setRaw("--popover-foreground", hexToHsl(p.textPrimary ?? (isLight ? "#141414" : "#f2f2f2")));
  setRaw("--muted", fgHsl);
  setRaw("--muted-foreground", hexToHsl(p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080")));
  setRaw("--input", fgAltHsl);
  setRaw("--ring", hexToHsl(p.brand));
  setRaw("--destructive", hexToHsl(p.destructive));
  setRaw("--destructive-foreground", hexToHsl(p.textPrimary ?? (isLight ? "#f2f2f2" : "#f2f2f2")));

  setRaw("color-scheme", resolvedMode);

  // Typography
  applyTypography(theme.typography);

  // Layout
  applyLayout(layout, root);

  // Components
  applyComponents(theme.components, root);
}

export function themeToCssVarMap(theme: TenantTheme): Record<string, string> {
  const { colors, layout } = theme;
  const resolvedMode = colors.mode;
  const isLight = resolvedMode === "light";
  const p = isLight && colors.lightPalette ? colors.lightPalette : colors;

  const bgHsl = hexToHsl(p.surface);
  const shift = isLight ? -6 : 8;
  const ov = p.advancedOverrides;
  const fgHsl = ov?.foreground ? hexToHsl(ov.foreground) : shiftLightness(bgHsl, shift);
  const fgAltHsl = ov?.foregroundAlt
    ? hexToHsl(ov.foregroundAlt)
    : shiftLightness(bgHsl, shift + 2);
  const accentHsl2 = hexToHsl(p.brand);
  const errHsl2 = hexToHsl(p.destructive);
  const bgAccentHsl = ov?.backgroundAccent
    ? hexToHsl(ov.backgroundAccent)
    : shiftLightness(accentHsl2, isLight ? 20 : -22);
  const bgErrHsl = ov?.backgroundError
    ? hexToHsl(ov.backgroundError)
    : shiftLightness(errHsl2, isLight ? 20 : -22);
  const textPrimHsl = hexToHsl(p.textPrimary ?? (isLight ? "#141414" : "#f2f2f2"));
  const textSecHsl = hexToHsl(p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080"));

  return {
    "--accent": hexToHsl(p.brand),
    "--highlight": hexToHsl(p.accent),
    "--background": bgHsl,
    "--background_alt": hexToHsl(p.surfaceMuted),
    // The two ends of a relief: the page's own background, lifted and sunk.
    // A neumorphic surface is carved out of the page, so its lit edge and its
    // shaded edge have to be that page's colour — a hardcoded black would
    // read as a hole in a dark theme and as dirt in a light one. A white page
    // has nothing above it, so the light theme leans on the sunk edge.
    "--surface-lift": shiftLightness(bgHsl, isLight ? 8 : 14),
    "--surface-sink": shiftLightness(bgHsl, isLight ? -14 : -7),
    "--background_accent": bgAccentHsl,
    "--background_error": bgErrHsl,
    "--background_warning": shiftLightness(hexToHsl(p.warning ?? "#f0a030"), isLight ? 20 : -22),
    "--error": hexToHsl(p.destructive),
    "--warning": hexToHsl(p.warning ?? "#f0a030"),
    "--border": hexToHsl(p.border),
    "--primary": textPrimHsl,
    "--secondary": textSecHsl,
    "--foreground": fgHsl,
    "--foreground_alt": fgAltHsl,
    "--accent-foreground": hexToHsl(p.brandForeground),
    "--highlight-foreground": hexToHsl(p.accentForeground),
    "--card": fgHsl,
    "--card-foreground": textPrimHsl,
    "--popover": fgHsl,
    "--popover-foreground": textPrimHsl,
    "--muted": fgHsl,
    "--muted-foreground": textSecHsl,
    "--input": fgAltHsl,
    "--ring": hexToHsl(p.brand),
    "--destructive": hexToHsl(p.destructive),
    "--destructive-foreground": textPrimHsl,
    "--radius": `${layout.borderRadiusBase}px`,
  };
}
