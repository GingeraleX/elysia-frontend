import { useCallback, useEffect, useMemo, useState } from "react";
import { useTheme } from "@/app/components/theme/ThemeContext";
import type { GlobeSettings } from "@/app/components/threejs/globeConfig";
import type { PaletteTokens } from "@/app/types/theme";

/**
 * Returns the relative luminance (0–1) of a CSS hex color.
 * Uses sRGB linearization per WCAG 2.x spec.
 */
function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "").padEnd(6, "0");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** True if the color is perceptually bright (luminance > 0.35). */
function isBright(hex: string): boolean {
  return hexLuminance(hex) > 0.35;
}

/**
 * Bridge between ThemeContext.blob and the GlobeSettings API.
 *
 * When colors.blobSyncFromPalette is true:
 *   - baseColor   = resolved palette's surface  (theme background)
 *   - lightAColor = resolved palette's accent
 *   - lightBColor = resolved palette's brand
 *
 * "Resolved palette" means lightPalette (if mode resolves to light and it exists)
 * or the main dark palette otherwise.
 */
export function useGlobeSettingsBridge() {
  const { theme, updateSection, saveUserOverride, resetToTenantDefault } = useTheme();

  // Track the OS/user preferred color scheme so we can pick the right palette
  const [prefersDark, setPrefersDark] = useState(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setPrefersDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  /** Resolved palette respects dark/light mode + lightPalette override */
  const resolvedPalette = useMemo((): PaletteTokens => {
    const { colors } = theme;
    const isLight =
      colors.mode === "light" ||
      (colors.mode === "system" && !prefersDark);

    if (isLight && colors.lightPalette) {
      return colors.lightPalette;
    }
    // Return the dark-palette tokens (ColorPalette extends PaletteTokens)
    const { mode: _mode, blobSyncFromPalette: _sync, lightPalette: _lp, ...dark } = colors;
    return dark as PaletteTokens;
  }, [theme, prefersDark]);

  // Derive GlobeSettings — honour colorSource === "palette", auto-zero noise on bright base
  const settings: GlobeSettings = useMemo(() => {
    const blob = theme.blob;
    let resolved: GlobeSettings;
    if (blob.colorSource === "palette") {
      resolved = {
        ...blob,
        baseColor: resolvedPalette.surface,
        lightAColor: resolvedPalette.accent,
        lightBColor: resolvedPalette.brand,
      };
    } else {
      resolved = { ...blob };
    }
    // If the body color is bright, kill noise so the highlight doesn't wash out
    if (isBright(resolved.baseColor ?? "#191919")) {
      resolved = { ...resolved, noiseStrength: 0 };
    }
    return resolved;
  }, [theme.blob, resolvedPalette]);

  const updateSetting = useCallback(<K extends keyof GlobeSettings>(key: K, value: GlobeSettings[K]) => {
    // If the user manually edits a palette-controlled color while sync is active,
    // automatically switch colorSource to "custom" so the change isn't overwritten.
    const paletteControlledKeys: (keyof GlobeSettings)[] = ["baseColor", "lightAColor", "lightBColor"];
    if (paletteControlledKeys.includes(key) && theme.blob.colorSource === "palette") {
      updateSection("blob", { ...theme.blob, [key]: value, colorSource: "custom" });
    } else {
      updateSection("blob", { ...theme.blob, [key]: value });
    }
  }, [theme.blob, updateSection]);

  const saveSettings = useCallback(() => {
    saveUserOverride();
    return true;
  }, [saveUserOverride]);

  const resetToDefaults = useCallback(() => {
    resetToTenantDefault();
  }, [resetToTenantDefault]);

  const cancelChanges = useCallback(() => {
    resetToTenantDefault();
  }, [resetToTenantDefault]);

  return {
    settings,
    hasUnsavedChanges: false, // managed by ThemeContext
    updateSetting,
    saveSettings,
    resetToDefaults,
    cancelChanges,
  };
}
