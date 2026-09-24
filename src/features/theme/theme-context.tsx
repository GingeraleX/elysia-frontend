"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { TenantTheme } from "@/domain/theme";
import {
  DEFAULT_THEME,
  readUserColorMode,
  writeUserColorMode,
  USER_COLOR_MODE_KEY,
} from "./utils/theme-defaults";
import { writeToCssVars } from "./utils/css-var-injector";
import { asTenantTheme } from "@/lib/queries/theme";
import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { getAuthToken } from "@/lib/auth";
import { resolveBrandName, setBrandName } from "@/domain/config/brand";

const THEME_USER_KEY = "theme.user";

/**
 * Overlay the user's personal dark/light choice (the single canonical key) onto
 * a base theme. When the user has never picked one, the base mode — the Default
 * Color Mode authored on the Theme page — is left untouched.
 */
function applyUserMode(t: TenantTheme): TenantTheme {
  const user = readUserColorMode();
  return user && user !== t.colors.mode ? { ...t, colors: { ...t.colors, mode: user } } : t;
}

interface ThemeContextValue {
  theme: TenantTheme;
  isLoading: boolean;
  updateSection: <K extends keyof TenantTheme>(section: K, value: TenantTheme[K]) => void;
  resetToTenantDefault: () => void;
  /** Save theme — persists to localStorage instantly AND syncs to the backend DB */
  saveUserOverride: () => Promise<void>;
  clearUserOverride: () => void;
  /** Set the user's personal dark/light choice. Persisted to the single
   *  canonical key and applied immediately, so the landing, the app shell and
   *  the login panel all stay in sync. Not an "unsaved" draft. */
  setColorMode: (mode: "light" | "dark") => void;
  hasUnsavedChanges: boolean;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  isLoading: false,
  updateSection: () => {},
  resetToTenantDefault: () => {},
  saveUserOverride: async () => {},
  clearUserOverride: () => {},
  setColorMode: () => {},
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
    if (!tenantDefault) return;
    // uuid "default" means the packaged theme — no real row came back, and
    // applying it would only wipe a saved override. One exception: the
    // unauthenticated white-label lookup has no row behind it by definition
    // (there is no JWT to read a tenant from) yet it is the only thing that can
    // brand the login and landing pages, and ThemeProvider builds it from
    // non-null fields alone. So an identity field being set proves the payload
    // is real. The footer switches count too — a tenant whose demo page only
    // differs by hiding "Powered by Weaviate" and Documentation changes
    // nothing else, and that decision must not be dropped here. Without this
    // carve-out the branding would be fetched, merged, and then dropped on the
    // floor right here.
    const wl = tenantDefault.whiteLabel;
    const branded = Boolean(
      wl?.brandName ||
      wl?.logoUrl ||
      wl?.faviconUrl ||
      wl?.loginTagline ||
      wl?.supportEmail ||
      wl?.docsUrl ||
      wl?.poweredByText ||
      wl?.poweredByLogoUrl ||
      wl?.githubUrl ||
      wl?.showPoweredBy === false ||
      wl?.showDocumentation === false ||
      wl?.showGithubLink === true,
    );
    if (tenantDefault.uuid === "default" && !branded) return;
    setTenantTheme(tenantDefault);
    try {
      const stored = localStorage.getItem(THEME_USER_KEY);
      if (!stored) setTheme(applyUserMode(tenantDefault));
    } catch {
      /* ignore */
    }
  }, [tenantDefault]);

  // On mount: apply localStorage override if present (takes priority over backend),
  // then overlay the user's personal color mode — or keep the Default Color Mode
  // when they have never picked one.
  useEffect(() => {
    // One-time migration from the pre-sync per-surface keys, so a choice made
    // before the unified preference existed is not lost on upgrade.
    try {
      if (!readUserColorMode()) {
        const legacy =
          localStorage.getItem("enviria.landing.colorMode") ?? localStorage.getItem("colorMode");
        if (legacy === "light" || legacy === "dark") writeUserColorMode(legacy);
      }
    } catch {
      /* ignore */
    }

    let base = baseline;
    try {
      const stored = localStorage.getItem(THEME_USER_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as TenantTheme;
        // Only a real saved row (a UUID of its own) may outrank the packaged
        // theme. Anything carrying uuid "default" is a snapshot of the old
        // built-in palette taken before themes could be persisted at all, and
        // keeping it would pin that palette forever on this device.
        // Re-decode so a row saved by an older editor (retired font literals,
        // missing fields) is normalized before it reaches the CSS injector or
        // the editor's selects, instead of silently selecting nothing.
        if (parsed?.uuid && parsed.uuid !== "default") base = asTenantTheme(parsed) ?? parsed;
        else localStorage.removeItem(THEME_USER_KEY);
      }
    } catch {
      /* ignore corrupt data */
    }
    const initial = applyUserMode(base);
    setTheme(initial);
    writeToCssVars(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep CSS vars in sync with the active theme, and publish the resolved brand
  // so the {brand} placeholder inside every locale string follows the tenant.
  // LocalizationProvider is mounted above this one (app/layout.tsx vs
  // AppShell / LandingScreen), so it cannot read the theme through context —
  // the store in app/config/brand is the bridge.
  useEffect(() => {
    writeToCssVars(theme);
    setBrandName(theme.whiteLabel.brandName);
  }, [theme]);

  // Keep browser tab title + favicon in sync with white-label config
  useEffect(() => {
    const wl = theme.whiteLabel;
    document.title = resolveBrandName(wl);
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = wl.faviconUrl || "/favicon.ico";
  }, [theme.whiteLabel]);

  // Cross-tab sync: another tab writing the canonical key updates this one.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== USER_COLOR_MODE_KEY) return;
      if (e.newValue === "light" || e.newValue === "dark") {
        const mode = e.newValue;
        setTheme((prev) => ({ ...prev, colors: { ...prev.colors, mode } }));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const updateSection = useCallback(
    <K extends keyof TenantTheme>(section: K, value: TenantTheme[K]) => {
      setTheme((prev) => ({ ...prev, [section]: value }));
      setHasUnsavedChanges(true);
    },
    [],
  );

  const resetToTenantDefault = useCallback(() => {
    setTheme(applyUserMode(tenantTheme));
    setHasUnsavedChanges(false);
  }, [tenantTheme]);

  // Personal dark/light choice: persisted to the single canonical key and
  // applied to the live theme immediately. Deliberately does NOT touch
  // hasUnsavedChanges — it is the user's own preference, not a draft of the
  // tenant theme, and it must not light up the Theme page "unsaved" banner.
  const setColorMode = useCallback((mode: "light" | "dark") => {
    writeUserColorMode(mode);
    setTheme((prev) =>
      prev.colors.mode === mode ? prev : { ...prev, colors: { ...prev.colors, mode } },
    );
  }, []);

  const saveUserOverride = useCallback(async () => {
    // Step 1: localStorage — instant, works offline
    try {
      localStorage.setItem(THEME_USER_KEY, JSON.stringify(theme));
      setHasUnsavedChanges(false);
    } catch {
      /* ignore */
    }

    // Step 2: backend DB — so settings survive across devices / cache clears
    try {
      // The JWT the whole app writes (AuthContext, SessionContext, api-client);
      // reading a "token" key here used to send an empty Bearer and the save
      // was rejected with 401, silently keeping the change device-local.
      const token = getAuthToken();
      const hasRealUuid = tenantTheme.uuid && tenantTheme.uuid !== "default";

      const payload = {
        name: theme.name || "My Theme",
        is_default: hasRealUuid ? (theme.is_default ?? true) : true,
        theme,
      };
      const auth = { Authorization: `Bearer ${token}` };
      if (hasRealUuid) {
        await api.settings.theme({ id: tenantTheme.uuid }).put(payload, { headers: auth });
      } else {
        const { data, error } = await api.settings.theme.post(payload, { headers: auth });
        const created = isRecord(data) && isRecord(data.theme) ? data.theme : null;
        if (!error && typeof created?.uuid === "string") {
          setTenantTheme((prev) => ({ ...prev, uuid: created.uuid as string }));
        }
      }
    } catch {
      // Backend failed — localStorage still has the data, no work lost on this device
    }
  }, [theme, tenantTheme]);

  const clearUserOverride = useCallback(() => {
    localStorage.removeItem(THEME_USER_KEY);
    setTheme(applyUserMode(tenantTheme));
    setHasUnsavedChanges(false);
  }, [tenantTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isLoading: false,
      updateSection,
      resetToTenantDefault,
      saveUserOverride,
      clearUserOverride,
      setColorMode,
      hasUnsavedChanges,
    }),
    [
      theme,
      updateSection,
      resetToTenantDefault,
      saveUserOverride,
      clearUserOverride,
      setColorMode,
      hasUnsavedChanges,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
