import type { TenantTheme, TenantThemePayload } from "@/app/types/theme";
import { asTenantThemePayload } from "@/lib/queries/theme";

/**
 * Exports a theme as a portable JSON string (strips tenant-specific IDs).
 */
export function exportThemeJson(theme: TenantTheme): string {
  const {
    uuid: _uuid,
    tenant_id: _tenantId,
    created_at: _createdAt,
    updated_at: _updatedAt,
    ...portable
  } = theme;
  return JSON.stringify(portable, null, 2);
}

/**
 * Imports a theme from a JSON string.
 * Validates required top-level keys and throws on missing fields.
 */
export function importThemeJson(json: string): TenantThemePayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Invalid JSON: could not parse theme file.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid theme: root must be an object.");
  }

  const obj = parsed as Record<string, unknown>;
  const required = ["name", "colors", "typography", "layout", "components", "blob"];
  for (const key of required) {
    if (!(key in obj)) {
      throw new Error(`Invalid theme: missing required field "${key}".`);
    }
  }

  const payload = asTenantThemePayload(obj);
  if (!payload) throw new Error("Invalid theme: not an object.");
  return payload;
}

/**
 * Encodes a theme as a base64 URL param (preview link).
 * Strips tenant-specific IDs so the link is portable.
 */
export function encodeThemeToUrlParam(theme: TenantTheme): string {
  const json = exportThemeJson(theme);
  if (typeof btoa !== "undefined") {
    return btoa(encodeURIComponent(json));
  }
  return Buffer.from(json).toString("base64");
}

/**
 * Decodes a theme from a base64 URL param.
 */
export function decodeThemeFromUrlParam(param: string): TenantThemePayload {
  let json: string;
  try {
    if (typeof atob !== "undefined") {
      json = decodeURIComponent(atob(param));
    } else {
      json = Buffer.from(param, "base64").toString("utf8");
    }
  } catch {
    throw new Error("Invalid theme link: could not decode parameter.");
  }
  return importThemeJson(json);
}
