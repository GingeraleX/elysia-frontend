/**
 * The brand name, decided in exactly one place.
 *
 * Two layers, because two different things get to say what the product is
 * called:
 *
 * 1. DEFAULT_BRAND_NAME — the deployment-wide default. Set once as
 *    DEFAULT_BRAND_NAME in the monorepo root .env and handed to this build as
 *    NEXT_PUBLIC_DEFAULT_BRAND_NAME (Next inlines NEXT_PUBLIC_* at build time,
 *    so the frontend cannot read the root file itself — run.ps1, build.ps1 and
 *    the Docker build args propagate it). This is what the UI says when no
 *    tenant brand is known: server-rendered metadata, JSON-LD, the 404 page,
 *    llms.txt, and every `brandName || DEFAULT` in the shell.
 *
 * 2. The tenant's own whiteLabel.brandName, resolved at runtime by the backend
 *    (/public/branding for the landing and login, /settings/theme for the
 *    workspace) and held in ThemeContext. It cannot simply be read from here:
 *    LocalizationProvider sits ABOVE ThemeProvider in the tree (app/layout.tsx
 *    mounts the first, AppShell and LandingScreen mount the second), so
 *    useTheme() is not in scope where t() is built. Hence the small store
 *    below — ThemeContext publishes the resolved brand, LocalizationProvider
 *    subscribes through useSyncExternalStore, and {brand} placeholders in the
 *    locale files follow the tenant without a single provider being reordered.
 *
 * Nothing in here touches React, the filesystem or the theme state, so it is
 * safe to import from server components, route handlers and client components
 * alike.
 */

import type { WhiteLabelConfig } from "@/app/types/theme";

/** Fallback of last resort, used when the env key is missing or blank. */
const FALLBACK_BRAND_NAME = "Elysia";

export const DEFAULT_BRAND_NAME: string =
  (process.env.NEXT_PUBLIC_DEFAULT_BRAND_NAME ?? "").trim() || FALLBACK_BRAND_NAME;

// ── Runtime brand (tenant white-label) ───────────────────────────────────────

let runtimeBrand = DEFAULT_BRAND_NAME;
const listeners = new Set<() => void>();

function normalize(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  return trimmed || DEFAULT_BRAND_NAME;
}

/** The brand to render right now: the tenant's when known, else the default. */
export function getBrandName(): string {
  return runtimeBrand;
}

/**
 * Publish the active theme's brand. Called by ThemeContext whenever the theme
 * changes; a no-op when the resolved value is unchanged, so the subscribers do
 * not re-render on every palette tweak.
 */
export function setBrandName(name: string | null | undefined): void {
  const next = normalize(name);
  if (next === runtimeBrand) return;
  runtimeBrand = next;
  listeners.forEach((listener) => listener());
}

/** Subscription for useSyncExternalStore. Server snapshot == client snapshot:
 *  the store starts at the build-time default on both. */
export function subscribeBrandName(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * `whiteLabel.brandName || DEFAULT_BRAND_NAME`, for component code that has the
 * theme in hand and only needs the string.
 */
export function resolveBrandName(
  whiteLabel?: Pick<WhiteLabelConfig, "brandName"> | null
): string {
  return normalize(whiteLabel?.brandName);
}
