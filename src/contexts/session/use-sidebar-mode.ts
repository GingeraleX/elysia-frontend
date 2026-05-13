"use client";

/**
 * Sidebar mode hook — a thin wrapper over `deriveSidebarMode` that
 * reads the workspace's `?page=` query parameter.
 *
 * Every view lives on one document now; the sidebar's highlight
 * follows the query param, not the path. The pathname is still
 * consulted because the marketing page ("/" and locale roots like
 * "/en") has no sidebar and must not respond to a query param at all
 * — a stray `?page=settings` on the landing page must not light up
 * the settings group.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isAppPathname } from "@/lib/i18n/paths";
import { deriveSidebarMode, type SidebarMode } from "./derive-mode";

export function useSidebarMode(): SidebarMode {
  const pathname = usePathname();
  const [mode, setMode] = useState<SidebarMode>("home");

  useEffect(() => {
    if (!isAppPathname(pathname)) return;
    const page =
      typeof window === "undefined"
        ? null
        : new URLSearchParams(window.location.search).get("page");
    setMode(deriveSidebarMode(page));
  }, [pathname]);

  return mode;
}
