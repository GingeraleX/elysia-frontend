import type { TenantTheme, TypographyConfig, LayoutConfig, ComponentsConfig } from "@/app/types/theme";

// ── Hex → HSL ─────────────────────────────────────────────────────────────────

export function hexToHsl(hex: string): string {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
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
      case r: hDeg = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: hDeg = ((b - r) / d + 2) / 6; break;
      default: hDeg = ((r - g) / d + 4) / 6;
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
  const newL = Math.min(100, Math.max(0, l + delta));
  return `${h} ${s}% ${newL}%`;
}

// ── Font helpers ──────────────────────────────────────────────────────────────

const FONT_STACKS: Record<string, string | null> = {
  system:  "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  inter:   "'Inter', system-ui, sans-serif",
  geist:   null, // null → use Next.js default (Space Grotesk via --font-text class)
  custom:  null, // applied separately via customFontFamily
};

const FONT_GOOGLE_URLS: Record<string, string> = {
  inter: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300..700;1,14..32,300..700&display=swap",
};

const MONO_STACKS: Record<string, string | null> = {
  system:      "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  "geist-mono": null,
  "fira-code": "'Fira Code', ui-monospace, Menlo, monospace",
  custom:      null,
};

const MONO_GOOGLE_URLS: Record<string, string> = {
  "fira-code": "https://fonts.googleapis.com/css2?family=Fira+Code:wght@300;400;500;600;700&display=swap",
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

function applyTypography(typo: TypographyConfig, layoutPreset: string): void {
  const body = document.body;
  const root = document.documentElement;

  // Enviria preset loads Instrument Serif (--font-display) and JetBrains Mono
  // (--font-mono) via next/font in layout.tsx.  Skip inline-style overrides so
  // those variables cascade from <html> to all descendants.
  const isEnviria = layoutPreset === "enviria";

  // ─ Text font (skip for Enviria — uses next/font --font-display + --font-text)
  if (!isEnviria) {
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
      if (stack !== null) {
        body.style.setProperty("--font-text", stack);
      } else {
        body.style.removeProperty("--font-text"); // revert to Next.js default
      }
    }
  } else {
    // Enviria — clean up any previously-set overrides
    removeFontLink("theme-font-text-custom");
    removeFontLink("theme-font-text-google");
    body.style.removeProperty("--font-text");
  }

  // ─ Mono font (skip for Enviria — JetBrains Mono from next/font)
  if (!isEnviria) {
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
      if (stack !== null) {
        body.style.setProperty("--font-mono", stack);
      } else {
        body.style.removeProperty("--font-mono");
      }
    }
  } else {
    // Enviria — clean up any previously-set overrides
    removeFontLink("theme-font-mono-custom");
    removeFontLink("theme-font-mono-google");
    body.style.removeProperty("--font-mono");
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
}

// ── Layout ────────────────────────────────────────────────────────────────────

function applyLayout(layout: LayoutConfig, root: HTMLElement): void {
  // Border radius already handled by color section, but also here for completeness
  root.style.setProperty("--radius", `${layout.borderRadiusBase}px`);

  // Spacing density — data attribute drives CSS vars in globals.css
  root.setAttribute("data-spacing", layout.spacingDensity);

  // Sidebar variant — consumed via CSS attribute selector in globals.css
  root.setAttribute("data-sidebar-variant", layout.sidebarVariant);

  // Layout preset — drives enviria layout CSS in globals.css
  root.setAttribute("data-layout-preset", layout.layoutPreset || "default");
}

// ── Components ────────────────────────────────────────────────────────────────

function applyComponents(comp: ComponentsConfig, root: HTMLElement): void {
  // Button roundness — CSS var consumed by button.tsx and globals.css
  const btnRadius: Record<string, string> = {
    sharp:   "0px",
    rounded: "var(--radius)",
    pill:    "9999px",
  };
  root.style.setProperty("--btn-radius", btnRadius[comp.buttonRoundness] ?? "var(--radius)");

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

  const set = (varName: string, hex: string) =>
    root.style.setProperty(varName, hexToHsl(hex));
  const setRaw = (varName: string, val: string) =>
    root.style.setProperty(varName, val);

  // Color mode — always a concrete "dark" | "light": either the user's explicit
  // choice (ThemeContext overlays it) or the theme's Default Color Mode. There
  // is no live "system" mode and the OS preference is never consulted.
  const resolvedMode = colors.mode;
  root.setAttribute("data-theme-mode", resolvedMode);

  // Use lightPalette when in light mode (if defined)
  const p = (resolvedMode === "light" && colors.lightPalette) ? colors.lightPalette : colors;

  const isLight = resolvedMode === "light";

  // ── Core palette vars ──────────────────────────────────────────────────────
  set("--accent",         p.brand);
  set("--highlight",      p.accent);
  set("--background",     p.surface);
  set("--background_alt", p.surfaceMuted);
  set("--error",          p.destructive);
  set("--warning",        p.warning ?? (isLight ? "#b45309" : "#f0a030"));
  set("--border",         p.border);

  // Text colors (auto-fallback based on mode)
  set("--primary",   p.textPrimary   ?? (isLight ? "#141414" : "#f2f2f2"));
  set("--secondary", p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080"));

  // ── Foreground / foreground_alt — derived from surface (or overridden) ───────
  const bgHsl = hexToHsl(p.surface);
  const shift = isLight ? -6 : 8;
  const ov = p.advancedOverrides;
  const fgHsl    = ov?.foreground    ? hexToHsl(ov.foreground)    : shiftLightness(bgHsl, shift);
  const fgAltHsl = ov?.foregroundAlt ? hexToHsl(ov.foregroundAlt) : shiftLightness(bgHsl, shift + 2);
  setRaw("--foreground",     fgHsl);
  setRaw("--foreground_alt", fgAltHsl);

  // ── Foreground text on brand / accent surfaces ─────────────────────────────
  set("--accent-foreground",    p.brandForeground);
  set("--highlight-foreground", p.accentForeground);

  // ── Derived accent backgrounds (for hover states, badges, etc.) ────────────
  const accentHsl = hexToHsl(p.brand);
  const errHsl    = hexToHsl(p.destructive);
  setRaw("--background_accent", ov?.backgroundAccent ? hexToHsl(ov.backgroundAccent) : shiftLightness(accentHsl, isLight ? 20 : -22));
  setRaw("--background_error",  ov?.backgroundError  ? hexToHsl(ov.backgroundError)  : shiftLightness(errHsl,    isLight ? 20 : -22));
  const warnHsl = hexToHsl(p.warning ?? (isLight ? "#b45309" : "#f0a030"));
  setRaw("--background_warning", shiftLightness(warnHsl, isLight ? 20 : -22));

  // ── Shadcn compatibility vars ──────────────────────────────────────────────
  // These map shadcn's naming conventions to our palette so that ALL shadcn
  // components (Dialog, DropdownMenu, Popover, Select, etc.) respect the theme.
  setRaw("--card",                   fgHsl);
  setRaw("--card-foreground",        hexToHsl(p.textPrimary   ?? (isLight ? "#141414" : "#f2f2f2")));
  setRaw("--popover",                fgHsl);
  setRaw("--popover-foreground",     hexToHsl(p.textPrimary   ?? (isLight ? "#141414" : "#f2f2f2")));
  setRaw("--muted",                  fgHsl);
  setRaw("--muted-foreground",       hexToHsl(p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080")));
  setRaw("--input",                  fgAltHsl);
  setRaw("--ring",                   hexToHsl(p.brand));
  setRaw("--destructive",            hexToHsl(p.destructive));
  setRaw("--destructive-foreground", hexToHsl(p.textPrimary   ?? (isLight ? "#f2f2f2" : "#f2f2f2")));

  setRaw("color-scheme", resolvedMode);

  // Typography
  applyTypography(theme.typography, layout.layoutPreset || "default");

  // Layout
  applyLayout(layout, root);

  // Components
  applyComponents(theme.components, root);
}

export function themeToCssVarMap(theme: TenantTheme): Record<string, string> {
  const { colors, layout } = theme;
  const resolvedMode = colors.mode;
  const isLight = resolvedMode === "light";
  const p = (isLight && colors.lightPalette) ? colors.lightPalette : colors;

  const bgHsl    = hexToHsl(p.surface);
  const shift    = isLight ? -6 : 8;
  const ov       = p.advancedOverrides;
  const fgHsl    = ov?.foreground    ? hexToHsl(ov.foreground)    : shiftLightness(bgHsl, shift);
  const fgAltHsl = ov?.foregroundAlt ? hexToHsl(ov.foregroundAlt) : shiftLightness(bgHsl, shift + 2);
  const accentHsl2 = hexToHsl(p.brand);
  const errHsl2    = hexToHsl(p.destructive);
  const bgAccentHsl = ov?.backgroundAccent ? hexToHsl(ov.backgroundAccent) : shiftLightness(accentHsl2, isLight ? 20 : -22);
  const bgErrHsl    = ov?.backgroundError  ? hexToHsl(ov.backgroundError)  : shiftLightness(errHsl2,    isLight ? 20 : -22);
  const textPrimHsl = hexToHsl(p.textPrimary   ?? (isLight ? "#141414" : "#f2f2f2"));
  const textSecHsl  = hexToHsl(p.textSecondary ?? (isLight ? "#5c5c5c" : "#808080"));

  return {
    "--accent":               hexToHsl(p.brand),
    "--highlight":            hexToHsl(p.accent),
    "--background":           bgHsl,
    "--background_alt":       hexToHsl(p.surfaceMuted),
    "--background_accent":    bgAccentHsl,
    "--background_error":     bgErrHsl,
    "--background_warning":   shiftLightness(hexToHsl(p.warning ?? "#f0a030"), isLight ? 20 : -22),
    "--error":                hexToHsl(p.destructive),
    "--warning":              hexToHsl(p.warning ?? "#f0a030"),
    "--border":               hexToHsl(p.border),
    "--primary":              textPrimHsl,
    "--secondary":            textSecHsl,
    "--foreground":           fgHsl,
    "--foreground_alt":       fgAltHsl,
    "--accent-foreground":    hexToHsl(p.brandForeground),
    "--highlight-foreground": hexToHsl(p.accentForeground),
    "--card":                 fgHsl,
    "--card-foreground":      textPrimHsl,
    "--popover":              fgHsl,
    "--popover-foreground":   textPrimHsl,
    "--muted":                fgHsl,
    "--muted-foreground":     textSecHsl,
    "--input":                fgAltHsl,
    "--ring":                 hexToHsl(p.brand),
    "--destructive":          hexToHsl(p.destructive),
    "--destructive-foreground": textPrimHsl,
    "--radius":               `${layout.borderRadiusBase}px`,
  };
}
