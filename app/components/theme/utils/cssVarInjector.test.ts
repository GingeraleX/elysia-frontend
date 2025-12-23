import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { writeToCssVars, themeToCssVarMap } from "./cssVarInjector";
import { DEFAULT_THEME } from "./themeDefaults";
import type { TenantTheme } from "@/app/types/theme";

describe("cssVarInjector", () => {
  describe("themeToCssVarMap", () => {
    it("should write all expected CSS variables for a valid theme", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      expect(vars["--color-brand"]).toBe(DEFAULT_THEME.colors.brand);
      expect(vars["--color-accent"]).toBe(DEFAULT_THEME.colors.accent);
      expect(vars["--font-base-size"]).toBe(`${DEFAULT_THEME.typography.baseFontSizePx}px`);
      expect(vars["--radius-base"]).toBe(`${DEFAULT_THEME.layout.borderRadiusBase}px`);
      expect(vars["--spacing-density"]).toBe(DEFAULT_THEME.layout.spacingDensity);
    });

    it("should include all 12 expected CSS variable keys", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      const expected = [
        "--color-brand", "--color-brand-fg", "--color-surface", "--color-surface-muted",
        "--color-accent", "--color-accent-fg", "--color-destructive", "--color-border",
        "--font-base-size", "--font-scale", "--radius-base", "--spacing-density",
      ];
      for (const key of expected) {
        expect(key in vars).toBe(true);
      }
    });
  });

  describe("writeToCssVars", () => {
    it("should not throw when called in a non-browser environment (SSR guard)", () => {
      // In bun:test there is no document — function should return silently
      expect(() => writeToCssVars(DEFAULT_THEME)).not.toThrow();
    });
  });
});

