"use client";

import React, { useEffect, useState } from "react";
import { ThemeContextProvider } from "./theme-context";
import type { TenantTheme, WhiteLabelConfig } from "@/app/types/theme";
import { DEFAULT_THEME } from "./utils/theme-defaults";
import { api } from "@/lib/eden";
import { isRecord } from "@/lib/queries/eden";
import { asTenantTheme } from "@/lib/queries/theme";
import { getAuthToken } from "@/lib/auth";

interface ThemeProviderProps {
  children: React.ReactNode;
  userId?: string | null;
}

/** What GET /public/branding exposes. Everything else on a theme stays private. */
type PublicBranding = {
  found?: boolean;
  domain?: string;
  guest?: boolean;
} & Partial<
  Pick<
    WhiteLabelConfig,
    | "brandName"
    | "logoUrl"
    | "faviconUrl"
    | "loginTagline"
    | "supportEmail"
    | "docsUrl"
    | "showPoweredBy"
    | "poweredByText"
    | "poweredByLogoUrl"
    | "showGithubLink"
    | "githubUrl"
    | "showDocumentation"
  >
>;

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
        const { data } = await api.settings.theme.active.get({
          headers: { Authorization: `Bearer ${token}` },
          fetch: { signal: controller.signal },
        });
        const active = isRecord(data) && isRecord(data.theme) ? data.theme : null;
        const theme = active ? asTenantTheme(active) : null;
        if (theme) setTenantDefault(theme);
      } catch {
        // Network error — fall back to DEFAULT_THEME silently
      }
    }

    /* Shared application step for both public lookups: null means "this
       tenant left it blank", not "clear it", so only real values are taken.
       That matters beyond tidiness: an object that is still byte-for-byte the
       packaged theme is what ThemeContext reads as "nothing arrived", and
       applying such an object would only wipe a saved local override for no
       reason. Note the booleans are tested by type — `false` is a value the
       tenant chose. */
    function mergeBranding(data: PublicBranding) {
      const branding: Partial<WhiteLabelConfig> = {};
      if (data.brandName) branding.brandName = data.brandName;
      if (data.logoUrl) branding.logoUrl = data.logoUrl;
      if (data.faviconUrl) branding.faviconUrl = data.faviconUrl;
      if (data.loginTagline) branding.loginTagline = data.loginTagline;
      if (data.supportEmail) branding.supportEmail = data.supportEmail;
      if (data.docsUrl) branding.docsUrl = data.docsUrl;
      if (data.poweredByText) branding.poweredByText = data.poweredByText;
      if (data.poweredByLogoUrl) branding.poweredByLogoUrl = data.poweredByLogoUrl;
      if (data.githubUrl) branding.githubUrl = data.githubUrl;
      if (typeof data.showPoweredBy === "boolean") branding.showPoweredBy = data.showPoweredBy;
      if (typeof data.showGithubLink === "boolean") branding.showGithubLink = data.showGithubLink;
      if (typeof data.showDocumentation === "boolean")
        branding.showDocumentation = data.showDocumentation;
      if (Object.keys(branding).length === 0) return;

      setTenantDefault((prev) => ({
        ...prev,
        whiteLabel: { ...prev.whiteLabel, ...branding },
      }));
    }

    async function fetchBranding(query: {
      domain?: string;
      guest?: string;
    }): Promise<PublicBranding | null> {
      try {
        const { data, error } = await api.public.branding.get({
          query,
          fetch: { signal: controller.signal },
        });
        if (error || !isRecord(data)) return null;
        // `found: false` is an answer, not a failure: an unrecognised domain keeps
        // the packaged theme.
        return data.found === true ? (data as PublicBranding) : null;
      } catch {
        // Network error or abort — the caller decides whether to fall back
        return null;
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
      const domain = typeof window === "undefined" ? "" : window.location.host;
      const data = await fetchBranding({ domain });
      if (data) mergeBranding(data);
    }

    /* Guest mode: a device fingerprint has no JWT, so this browser cannot name
       its tenant, and the demo tenant usually has no primaryDomain — the
       domain lookup above found nothing and the guest kept the packaged
       Enviria theme, i.e. the sidebar footer went on offering "Powered by
       Weaviate" and Documentation after the operator had switched them off
       in the Theme editor. The backend resolves the showcase tenant (the same
       one /guest/collections reads) and answers with its white label. With no
       saved theme yet, the domain lookup still runs. */
    async function fetchGuestBranding() {
      const data = await fetchBranding({ guest: "1" });
      if (data) return mergeBranding(data);
      if (controller.signal.aborted) return;
      await fetchPublicBranding();
    }

    const token = getAuthToken();
    // Guest mode is a localStorage flag rather than a context value: the
    // landing and login trees mount this provider without an auth context,
    // and the flag is what AuthContext itself reads.
    let guestMode = false;
    try {
      guestMode = localStorage.getItem("guest_mode") === "true";
    } catch {
      /* ignore */
    }

    if (userId && token) fetchActiveTheme(token);
    else if (guestMode) fetchGuestBranding();
    else fetchPublicBranding();

    return () => controller.abort();
  }, [userId]);

  return <ThemeContextProvider tenantDefault={tenantDefault}>{children}</ThemeContextProvider>;
}
