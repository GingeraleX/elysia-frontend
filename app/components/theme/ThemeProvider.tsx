"use client";

import React, { useEffect, useState } from "react";
import { ThemeContextProvider } from "./ThemeContext";
import type { TenantTheme, WhiteLabelConfig } from "@/app/types/theme";
import { DEFAULT_THEME } from "./utils/themeDefaults";
import { host } from "@/app/components/host";
import { getAuthToken } from "@/lib/auth";

interface ThemeProviderProps {
  children: React.ReactNode;
  userId?: string | null;
}

/** What GET /public/branding exposes. Everything else on a theme stays private. */
type PublicBranding = {
  found?: boolean;
  domain?: string;
} & Partial<Pick<WhiteLabelConfig,
  "brandName" | "logoUrl" | "faviconUrl" | "loginTagline" | "supportEmail" | "docsUrl" | "showPoweredBy" | "showGithubLink"
>>;

/**
 * ThemeProvider — fetches the tenant's active theme from the backend,
 * then wraps children in ThemeContextProvider with the resolved theme.
 *
 * Must be placed high in the tree (e.g., inside AppProviders in page.tsx).
 */
export function ThemeProvider({ children, userId }: ThemeProviderProps) {
  const [tenantDefault, setTenantDefault] = useState<TenantTheme>(DEFAULT_THEME);

  useEffect(() => {
    const controller = new AbortController();

    /* Authenticated: the tenant's whole active theme — palette, typography,
       blob, everything. tenantId comes from the JWT, so this needs a token.
       The token lives under `auth_token` (see lib/auth): reading a bare "token"
       key here used to send `Bearer ` and made this call 401 for everybody,
       which is why the saved theme never came back. */
    async function fetchActiveTheme(token: string) {
      try {
        const res = await fetch(`${host}/settings/theme/active`, {
          headers: {
            Authorization: `Bearer ${token}`,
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

    /* Unauthenticated: the public white-label lookup, resolved by domain.
       This is the landing and login pages, and until now neither had any way
       to learn who it was representing: /settings/theme/active answers
       `{ theme: null }` without a JWT, so this branch fetched nothing at all
       and a tenant's own login page still said Elysia.
       The domain is sent explicitly because in direct-backend mode the Host
       header the API sees is the API's own host, not the visitor's site —
       window.location.host is the only value that survives that hop. A
       localhost dev resolves to nothing and keeps the defaults, which is the
       right answer for an unrecognised domain. */
    async function fetchPublicBranding() {
      try {
        const domain = typeof window === "undefined" ? "" : window.location.host;
        const res = await fetch(
          `${host}/public/branding?domain=${encodeURIComponent(domain)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as PublicBranding;
        if (!data?.found) return;

        /* null means "this tenant left it blank", not "clear it", so only real
           values are taken. That matters beyond tidiness: an object that is
           still byte-for-byte the packaged theme is what ThemeContext reads as
           "nothing arrived", and applying such an object would only wipe a
           saved local override for no reason. Note the booleans are tested by
           type — `false` is a value the tenant chose. */
        const branding: Partial<WhiteLabelConfig> = {};
        if (data.brandName)    branding.brandName = data.brandName;
        if (data.logoUrl)      branding.logoUrl = data.logoUrl;
        if (data.faviconUrl)   branding.faviconUrl = data.faviconUrl;
        if (data.loginTagline) branding.loginTagline = data.loginTagline;
        if (data.supportEmail) branding.supportEmail = data.supportEmail;
        if (data.docsUrl)      branding.docsUrl = data.docsUrl;
        if (typeof data.showPoweredBy === "boolean")  branding.showPoweredBy = data.showPoweredBy;
        if (typeof data.showGithubLink === "boolean") branding.showGithubLink = data.showGithubLink;
        if (Object.keys(branding).length === 0) return;

        setTenantDefault((prev) => ({
          ...prev,
          whiteLabel: { ...prev.whiteLabel, ...branding },
        }));
      } catch {
        // Same silent fallback as the authenticated path
      }
    }

    // Guest mode has a device fingerprint as its user id but no JWT, so the
    // tenant theme is out of reach; fall through to the public branding lookup
    // rather than firing a request that is guaranteed to 401.
    const token = getAuthToken();
    if (userId && token) fetchActiveTheme(token);
    else fetchPublicBranding();

    return () => controller.abort();
  }, [userId]);

  return (
    <ThemeContextProvider tenantDefault={tenantDefault}>
      {children}
    </ThemeContextProvider>
  );
}

