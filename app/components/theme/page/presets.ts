import type { TenantTheme } from "@/app/types/theme";

// ─── Custom-preset CRUD (localStorage) ────────────────────────────────────────

export const CUSTOM_PRESETS_KEY = "theme.presets.custom";

export type CustomPreset = Omit<TenantTheme, "uuid" | "tenant_id" | "created_at" | "updated_at">;

export function loadCustomPresets(): CustomPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
export function saveCustomPresets(presets: CustomPreset[]) {
  localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
}
