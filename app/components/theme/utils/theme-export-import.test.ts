import { describe, it, expect } from "bun:test";
import {
  exportThemeJson,
  importThemeJson,
  encodeThemeToUrlParam,
  decodeThemeFromUrlParam,
} from "./theme-export-import";
import { DEFAULT_THEME } from "./theme-defaults";

describe("themeExportImport", () => {
  describe("exportThemeJson", () => {
    it("should export theme as valid JSON omitting tenant_id and uuid", () => {
      const json = exportThemeJson(DEFAULT_THEME);
      const parsed = JSON.parse(json);
      expect(parsed.uuid).toBeUndefined();
      expect(parsed.tenant_id).toBeUndefined();
      expect(parsed.name).toBe(DEFAULT_THEME.name);
      expect(parsed.colors).toBeDefined();
    });
  });

  describe("importThemeJson", () => {
    it("should import and validate theme JSON against required fields", () => {
      const json = exportThemeJson(DEFAULT_THEME);
      const theme = importThemeJson(json);
      expect(theme.name).toBe(DEFAULT_THEME.name);
      expect(theme.colors).toBeDefined();
    });

    it("should reject import with missing required fields", () => {
      const json = JSON.stringify({ name: "Bad Theme" }); // missing colors, typography, etc.
      expect(() => importThemeJson(json)).toThrow(/missing required field/);
    });

    it("should throw on invalid JSON", () => {
      expect(() => importThemeJson("not json")).toThrow(/Invalid JSON/);
    });
  });

  describe("encodeThemeToUrlParam / decodeThemeFromUrlParam", () => {
    it("should round-trip encode/decode a theme", () => {
      const param = encodeThemeToUrlParam(DEFAULT_THEME);
      const decoded = decodeThemeFromUrlParam(param);
      expect(decoded.name).toBe(DEFAULT_THEME.name);
      expect(decoded.colors.brand).toBe(DEFAULT_THEME.colors.brand);
    });
  });
});
