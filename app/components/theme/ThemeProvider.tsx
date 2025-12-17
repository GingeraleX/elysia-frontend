"use client";

import React, { useEffect, useState } from "react";
import { ThemeContextProvider } from "./ThemeContext";
import type { TenantTheme } from "@/app/types/theme";
import { DEFAULT_THEME } from "./utils/themeDefaults";
import { host } from "@/app/components/host";

interface ThemeProviderProps {
  children: React.ReactNode;
  userId?: string | null;
}

/**
 * ThemeProvider — fetches the tenant's active theme from the backend,
 * then wraps children in ThemeContextProvider with the resolved theme.
 *
 * Must be placed high in the tree (e.g., inside AppProviders in page.tsx).
 */
export function ThemeProvider({ children, userId }: ThemeProviderProps) {
  const [tenantDefault, setTenantDefault] = useState<TenantTheme>(DEFAULT_THEME);

  useEffect(() => {
    if (!userId) return;

    const controller = new AbortController();

    async function fetchActiveTheme() {
      try {
        const res = await fetch(`${host}/settings/theme/active`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") ?? ""}`,
          },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json() as { theme?: TenantTheme };
        if (data.theme) {
          setTenantDefault(data.theme);
        }
      } catch {
        // Network error — fall back to DEFAULT_THEME silently
      }
    }

    fetchActiveTheme();
    return () => controller.abort();
  }, [userId]);

  return (
    <ThemeContextProvider tenantDefault={tenantDefault}>
      {children}
    </ThemeContextProvider>
  );
}

