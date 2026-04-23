"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/auth-context";
import { LogOut, Settings, Sun, Moon } from "lucide-react";
import { at } from "@/lib/narrow";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";

// ── Color mode types & helpers ────────────────────────────────────────────────
type ColorMode = "dark" | "light";
const MODE_CYCLE: ColorMode[] = ["dark", "light"];
const MODE_ICONS: Record<ColorMode, React.ReactNode> = {
  dark: <Moon size={15} />,
  light: <Sun size={15} />,
};
const MODE_LABELS: Record<ColorMode, string> = {
  dark: "Dark",
  light: "Light",
};

/** The mode after `mode` in the cycle — the list is authored, so it is never short. */
const modeAfter = (mode: ColorMode): ColorMode =>
  at(MODE_CYCLE, (MODE_CYCLE.indexOf(mode) + 1) % MODE_CYCLE.length, "next colour mode");

/**
 * UserProfile Component — avatar bubble + dropdown with:
 *  • Settings link
 *  • Color mode cycle (dark → light)
 *  • Logout / exit guest mode
 */
export function UserProfile({
  inline = false,
  variant = "avatar",
}: {
  inline?: boolean;
  variant?: "avatar" | "sidebar";
}) {
  const { user, isGuest, logout } = useAuth();
  const { theme, setColorMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { t } = useLocalization();

  // Generate display name & initials
  const defaultName = user?.email?.split("@")[0] || (isGuest ? "Ospite" : "");
  const label = defaultName;

  // ── Color mode state ─────────────────────────────────────────────────────
  // The live mode comes straight from ThemeContext, which already resolves the
  // user's personal choice (single canonical key) over the tenant Default Color
  // Mode — so this cycle button always reflects and drives the same synced
  // preference used by the landing toggle and the login panel.
  const colorMode: ColorMode = theme.colors.mode;

  const cycleColorMode = useCallback(() => {
    setColorMode(modeAfter(colorMode));
  }, [colorMode, setColorMode]);

  // ── Outside-click close ──────────────────────────────────────────────────
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!user && !isGuest) return null;

  const initials = user ? user.email.substring(0, 2).toUpperCase() : "GU";

  const menuPosition =
    variant === "sidebar"
      ? "absolute bottom-12 left-0 mb-1 w-full min-w-56"
      : "absolute top-11 right-0 mt-1 w-60";

  return (
    <div
      className={`${inline ? "relative" : "fixed top-4 right-4 z-50"} ${variant === "sidebar" ? "w-full" : ""}`}
      ref={menuRef}
    >
      {/* Avatar Button */}
      {variant === "sidebar" ? (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex h-11 w-full items-center gap-3 rounded-md border border-border/60 bg-background_alt/20 px-2.5 text-left transition-colors hover:bg-foreground_alt"
          title={label}
        >
          <span className="flex shrink-0 items-center justify-center h-8 w-8 overflow-hidden rounded-full border border-accent/30 bg-gradient-to-br from-accent to-highlight font-semibold text-sm text-background">
            {initials}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold leading-tight text-primary">{label}</span>
            <span className="truncate text-xs leading-tight text-secondary">Account</span>
          </span>
        </button>
      ) : (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-9 h-9 rounded-full bg-gradient-to-br from-accent to-highlight flex items-center justify-center text-background font-semibold text-sm hover:shadow-lg hover:shadow-accent/50 transition-all duration-300 cursor-pointer border border-accent/30 scale-100 hover:scale-105 active:scale-95"
          title={user ? user.email : "Guest Mode"}
        >
          {initials}
        </button>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`${menuPosition} bg-foreground border border-border rounded-lg shadow-lg overflow-hidden fade-in z-50`}
        >
          {/* User Info */}
          <div className="p-4 border-b border-border">
            <p className="text-xs text-secondary">
              {isGuest ? t("auth.guestMode") : t("auth.loggedIn")}
            </p>
            <p className="text-sm font-medium text-primary truncate mt-1">
              {user?.email || t("auth.guest")}
            </p>
            {user?.role && (
              <p className="text-xs text-accent mt-2 capitalize">{user.role.toLowerCase()}</p>
            )}
          </div>

          {/* Menu Items */}
          <div className="p-2 space-y-1">
            {/* Settings */}
            {user && (
              <button
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-background_alt text-sm text-secondary hover:text-primary transition-colors duration-200"
              >
                <Settings size={15} />
                {t("nav.settings")}
              </button>
            )}

            {/* Color mode cycle */}
            <button
              onClick={cycleColorMode}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md hover:bg-background_alt text-sm text-secondary hover:text-primary transition-colors duration-200"
              title={`Switch to ${modeAfter(colorMode)} mode`}
            >
              <span className="flex items-center gap-3">
                {MODE_ICONS[colorMode]}
                <span>{MODE_LABELS[colorMode]} mode</span>
              </span>
              <span className="text-xs text-secondary/60">
                → {MODE_LABELS[modeAfter(colorMode)]}
              </span>
            </button>

            {/* Logout */}
            <button
              onClick={() => {
                logout();
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-background_error/20 text-sm text-error hover:text-error transition-colors duration-200"
            >
              <LogOut size={15} />
              {isGuest ? t("auth.exitGuestMode") : t("auth.logout")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
