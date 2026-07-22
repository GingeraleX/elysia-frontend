/**
 * Theme decoding.
 *
 * A tenant theme arrives as JSON: the active-theme route, the theme editor's
 * payload, and an imported file all carry the same nested object. These decoders
 * start from `DEFAULT_THEME` and copy each block key by key, so a theme saved
 * before a field existed — or by an older editor — still renders instead of
 * handing the CSS-variable generator `undefined` (which used to be spelled
 * `value as unknown as TenantTheme`).
 */

import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type {
  BlobConfig,
  ColorPalette,
  ComponentsConfig,
  LayoutConfig,
  PaletteTokens,
  TenantTheme,
  TenantThemePayload,
  TypographyConfig,
  WhiteLabelConfig,
} from "@/domain/theme";
import { isRecord } from "./eden";
import { bool, iso, nullableStr, num, rec, str } from "./narrow";

/** Copy only same-kind primitives, and recurse one level for nested blocks. */
function overlay<T extends object>(template: T, value: unknown): T {
  const source = rec(value);
  const out: Record<string, unknown> = Object.fromEntries(Object.entries(template));
  for (const key of Object.keys(out)) {
    const incoming = source[key];
    if (incoming === undefined) continue;
    const fallback = out[key];
    if (isRecord(fallback)) {
      if (isRecord(incoming)) out[key] = overlay(fallback, incoming);
      continue;
    }
    // A default that holds no value of its own (null) accepts whatever the
    // incoming theme says: null means "unset", not "must stay unset". Without
    // this, the strings a theme sets on those fields — the documentation URL,
    // the attribution text, the support address — were dropped on the way in,
    // because a null default and a string value are not of the same kind.
    if (fallback === null || typeof incoming === typeof fallback) out[key] = incoming;
  }
  return out as T;
}

function asWhiteLabel(value: unknown): WhiteLabelConfig {
  return overlay(DEFAULT_THEME.whiteLabel, value);
}

function asPaletteTokens(value: unknown, template: PaletteTokens): PaletteTokens {
  return overlay(template, value);
}

function asColorPalette(value: unknown): ColorPalette {
  const source = rec(value);
  const base = overlay(DEFAULT_THEME.colors, value);
  return {
    ...base,
    mode: source.mode === "light" ? "light" : "dark",
    lightPalette: isRecord(source.lightPalette)
      ? asPaletteTokens(source.lightPalette, DEFAULT_THEME.colors)
      : null,
  };
}

function asTypography(value: unknown): TypographyConfig {
  const source = rec(value);
  const base = overlay(DEFAULT_THEME.typography, value);
  return {
    ...base,
    // The fallback is the packaged default, not `allowed[0]` and not `base`: the
    // overlay copies any string, so `base` already holds the unknown literal.
    fontFamily: fontChoice(
      source.fontFamily,
      ["system", "inter", "space-grotesk", "manrope", "instrument-serif", "custom"],
      DEFAULT_THEME.typography.fontFamily,
    ),
    monoFontFamily: fontChoice(
      source.monoFontFamily,
      ["system", "jetbrains-mono", "fira-code", "custom"],
      DEFAULT_THEME.typography.monoFontFamily,
    ),
  };
}

function fontChoice<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  for (const candidate of allowed) if (candidate === value) return candidate;
  return fallback;
}

function asLayout(value: unknown, legacyTypography?: unknown): LayoutConfig {
  const base = overlay(DEFAULT_THEME.layout, value);
  // The row spacing was the padding inside each row before it became the gap
  // between the rows. A theme saved before the move still carries the old
  // field — adopt it once, so the number the owner chose survives the change
  // of meaning instead of snapping back to the default.
  if (rec(value).sidebarRowSpacingPx === undefined) {
    const legacy = rec(value).sidebarRowPaddingPx;
    const older = rec(legacyTypography).sidebarRowPaddingPx;
    const adopted = typeof legacy === "number" ? legacy : older;
    if (typeof adopted === "number") base.sidebarRowSpacingPx = adopted;
  }
  return base;
}

function asComponents(value: unknown): ComponentsConfig {
  return overlay(DEFAULT_THEME.components, value);
}

function asBlob(value: unknown): BlobConfig {
  return overlay(DEFAULT_THEME.blob, value);
}

/** The editor/import payload: everything except the server-managed identifiers. */
export function asTenantThemePayload(value: unknown): TenantThemePayload | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name, DEFAULT_THEME.name),
    is_default: bool(value.is_default),
    whiteLabel: asWhiteLabel(value.whiteLabel),
    colors: asColorPalette(value.colors),
    typography: asTypography(value.typography),
    layout: asLayout(value.layout, value.typography),
    components: asComponents(value.components),
    blob: asBlob(value.blob),
  };
}

/** A theme row as the API returns it, with its identifiers. */
export function asTenantTheme(value: unknown): TenantTheme | null {
  if (!isRecord(value)) return null;
  const payload = asTenantThemePayload(value);
  if (!payload) return null;
  return {
    ...payload,
    uuid: str(value.uuid, DEFAULT_THEME.uuid),
    tenant_id: str(value.tenant_id),
    created_at: iso(value.created_at),
    updated_at: iso(value.updated_at),
  };
}

/** Unused-but-exported guard so a value that is not a theme is visibly rejected. */
export function isTenantTheme(value: unknown): boolean {
  return asTenantTheme(value) !== null && nullableStr(rec(value).uuid) !== null;
}

/** Numeric theme inputs sometimes arrive as strings from form fields. */
export const themeNumber = num;
