/**
 * Saved theme presets: where they live, and the list arithmetic around them.
 *
 * A preset is a whole theme minus the four server-managed fields, so "save
 * current" is a copy and "apply" is seven section writes. Both used to be
 * closures inside the page, which made the rules untestable: does saving a name
 * twice replace or duplicate? Does deleting the active preset clear the
 * highlight? Those are answered here, as functions over arrays and a storage
 * port.
 */

import { BUILT_IN_PRESETS } from "@/app/components/theme/utils/theme-presets";
import type { TenantTheme } from "@/app/types/theme";

export const CUSTOM_PRESETS_KEY = "theme.presets.custom";

export type CustomPreset = Omit<TenantTheme, "uuid" | "tenant_id" | "created_at" | "updated_at">;

/** The slice of `Storage` this module needs — narrow so a test can pass a map. */
export type PresetStorage = Pick<Storage, "getItem" | "setItem">;

/** Writes a section of the live theme draft. Same signature the context exposes. */
export type UpdateSection = <K extends keyof TenantTheme>(key: K, value: TenantTheme[K]) => void;

/**
 * Read the saved presets. Total by design: absent storage (server render),
 * missing key, malformed JSON and a JSON value that is not an array all mean
 * "no presets", because a corrupt entry must not take the editor down.
 */
export function readPresets(storage: PresetStorage | null): CustomPreset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomPreset[]) : [];
  } catch {
    return [];
  }
}

export function writePresets(storage: PresetStorage | null, presets: CustomPreset[]): void {
  storage?.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
}

/** The browser's localStorage, or null during a server render. */
export function browserStorage(): PresetStorage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

export function loadCustomPresets(): CustomPreset[] {
  return readPresets(browserStorage());
}

export function saveCustomPresets(presets: CustomPreset[]): void {
  writePresets(browserStorage(), presets);
}

/**
 * Which chip is highlighted on first render. Derived from the live theme name so
 * a tenant that is already on "Enviria" opens with Enviria lit, not "Default".
 */
export function resolveActivePresetName(
  themeName: string,
  custom: CustomPreset[],
  builtIn: { name: string }[] = BUILT_IN_PRESETS,
): string {
  const names = [...builtIn.map((preset) => preset.name), ...custom.map((preset) => preset.name)];
  return names.includes(themeName) ? themeName : "Default";
}

/**
 * Save-or-replace by name. Names are trimmed at the door, and the new preset
 * takes the place of an existing one rather than appearing twice — otherwise
 * two chips with the same label would apply different themes.
 */
export function upsertPreset(
  presets: CustomPreset[],
  name: string,
  preset: CustomPreset,
): CustomPreset[] {
  const trimmed = name.trim();
  return [...presets.filter((entry) => entry.name !== trimmed), { ...preset, name: trimmed }];
}

export function removePreset(presets: CustomPreset[], name: string): CustomPreset[] {
  return presets.filter((entry) => entry.name !== name);
}

/**
 * Applying a preset means writing every section of the draft. The order is the
 * theme's own field order — name first, because that is what the preset gallery
 * reads back to decide which chip is active.
 */
export function applyPresetSections(updateSection: UpdateSection, preset: CustomPreset): void {
  updateSection("name", preset.name);
  updateSection("whiteLabel", preset.whiteLabel);
  updateSection("colors", preset.colors);
  updateSection("typography", preset.typography);
  updateSection("layout", preset.layout);
  updateSection("components", preset.components);
  updateSection("blob", preset.blob);
}
