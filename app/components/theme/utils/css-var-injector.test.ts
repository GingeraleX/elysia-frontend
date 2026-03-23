import { describe, it, expect } from "bun:test";
import { writeToCssVars, themeToCssVarMap, hexToHsl } from "./css-var-injector";
import { DEFAULT_THEME } from "./theme-defaults";

describe("cssVarInjector", () => {
  describe("themeToCssVarMap", () => {
    // The map emits the shadcn-style variable names as HSL triples; the earlier
    // `--color-*`/`--font-*` names this file asserted no longer exist in the
    // implementation, so the assertions follow the contract the app actually uses.
    it("derives the accent and ring variables from the brand colour", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      expect(vars["--accent"]).toBe(hexToHsl(DEFAULT_THEME.colors.brand));
      expect(vars["--ring"]).toBe(hexToHsl(DEFAULT_THEME.colors.brand));
      expect(vars["--highlight"]).toBe(hexToHsl(DEFAULT_THEME.colors.accent));
      expect(vars["--radius"]).toBe(`${DEFAULT_THEME.layout.borderRadiusBase}px`);
    });

    it("emits every core variable the theme layer consumes", () => {
      const vars = themeToCssVarMap(DEFAULT_THEME);
      const expected = [
        "--accent",
        "--background",
        "--foreground",
        "--border",
        "--primary",
        "--secondary",
        "--muted",
        "--destructive",
        "--ring",
        "--card",
        "--popover",
        "--radius",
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
