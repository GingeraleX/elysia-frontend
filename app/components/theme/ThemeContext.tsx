"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { TenantTheme } from "@/app/types/theme";
import { DEFAULT_THEME } from "./utils/themeDefaults";
import { writeToCssVars } from "./utils/cssVarInjector";
import { host } from "@/app/components/host";

const THEME_USER_KEY = "theme.user";

interface ThemeContextValue {
  theme: TenantTheme;
  isLoading: boolean;
  updateSection: <K extends keyof TenantTheme>(section: K, value: TenantTheme[K]) => void;
  resetToTenantDefault: () => void;
  /** Save theme — persists to localStorage instantly AND syncs to the backend DB */
  saveUserOverride: () => Promise<void>;
  clearUserOverride: () => void;
  hasUnsavedChanges: boolean;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  isLoading: false,
  updateSection: () => {},
  resetToTenantDefault: () => {},
  saveUserOverride: async () => {},
  clearUserOverride: () => {},
  hasUnsavedChanges: false,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

interface ThemeContextProviderProps {
  children: React.ReactNode;
  tenantDefault?: TenantTheme;
}

export function ThemeContextProvider({ children, tenantDefault }: ThemeContextProviderProps) {
  const baseline = tenantDefault ?? DEFAULT_THEME;

  const [tenantTheme, setTenantTheme] = useState<TenantTheme>(baseline);
  const [theme, setTheme] = useState<TenantTheme>(baseline);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // When ThemeProvider finishes its async backend fetch, tenantDefault prop changes.
  // Sync tenantTheme so saveUserOverride knows the real UUID for PUT vs POST.
  // Only overwrite the working theme if the user has no localStorage override.
  useEffect(() => {
    if (!tenantDefault || tenantDefault.uuid === "default") return;
    setTenantTheme(tenantDefault);
    try {
      const stored = localStorage.getItem(THEME_USER_KEY);
      if (!stored) setTheme(tenantDefault);
    } catch { /* ignore */ }
  }, [tenantDefault]);

  // On mount: apply localStorage override if present (takes priority over backend)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_USER_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as TenantTheme;
        setTheme(parsed);
        writeToCssVars(parsed);
        return;
      }
    } catch { /* ignore corrupt data */ }
    writeToCssVars(baseline);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep CSS vars in sync with active theme
  useEffect(() => { writeToCssVars(theme); }, [theme]);

  // Keep browser tab title + favicon in sync with white-label config
  useEffect(() => {
    const wl = theme.whiteLabel;
    document.title = wl.brandName || "Elysia";
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = wl.faviconUrl || "/favicon.ico";
  }, [theme.whiteLabel]);

  const updateSection = useCallback(<K extends keyof TenantTheme>(section: K, value: TenantTheme[K]) => {
    setTheme((prev) => ({ ...prev, [section]: value }));
    setHasUnsavedChanges(true);
  }, []);

  const resetToTenantDefault = useCallback(() => {
    setTheme(tenantTheme);
    setHasUnsavedChanges(false);
  }, [tenantTheme]);

  const saveUserOverride = useCallback(async () => {
    // Step 1: localStorage — instant, works offline
    try {
      localStorage.setItem(THEME_USER_KEY, JSON.stringify(theme));
      setHasUnsavedChanges(false);
    } catch { /* ignore */ }

    // Step 2: backend DB — so settings survive across devices / cache clears
    try {
      const token = localStorage.getItem("token") ?? "";
      const hasRealUuid = tenantTheme.uuid && tenantTheme.uuid !== "default";

      if (hasRealUuid) {
        await fetch(`${host}/settings/theme/${tenantTheme.uuid}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ name: theme.name || "My Theme", is_default: theme.is_default ?? true, theme }),
        });
      } else {
        const res = await fetch(`${host}/settings/theme`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ name: theme.name || "My Theme", is_default: true, theme }),
        });
        if (res.ok) {
          const data = await res.json() as { theme?: { uuid?: string } };
          if (data.theme?.uuid) {
            setTenantTheme((prev) => ({ ...prev, uuid: data.theme!.uuid! }));
          }
        }
      }
    } catch {
      // Backend failed — localStorage still has the data, no work lost on this device
    }
  }, [theme, tenantTheme]);

  const clearUserOverride = useCallback(() => {
    localStorage.removeItem(THEME_USER_KEY);
    setTheme(tenantTheme);
    setHasUnsavedChanges(false);
  }, [tenantTheme]);

  const value = useMemo<ThemeContextValue>(() => ({
    theme,
    isLoading: false,
    updateSection,
    resetToTenantDefault,
    saveUserOverride,
    clearUserOverride,
    hasUnsavedChanges,
  }), [theme, updateSection, resetToTenantDefault, saveUserOverride, clearUserOverride, hasUnsavedChanges]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
