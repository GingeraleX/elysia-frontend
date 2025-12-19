"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/app/components/contexts/AuthContext";
import { LogOut, Settings, FlaskConical, Sun, Moon } from "lucide-react";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";
import { useTheme } from "@/app/components/theme/ThemeContext";

// ── Color mode types & helpers ────────────────────────────────────────────────
type ColorMode = "dark" | "light";
const MODE_CYCLE: ColorMode[] = ["dark", "light"];
const MODE_ICONS: Record<ColorMode, React.ReactNode> = {
  dark:   <Moon size={15} />,
  light:  <Sun size={15} />,
};
const MODE_LABELS: Record<ColorMode, string> = {
  dark:   "Dark",
  light:  "Light",
};


// ── Mock mode helpers ─────────────────────────────────────────────────────────
const MOCK_LS_KEY = "mockMode";
const MOCK_SESSION: Record<string, string> = {
  auth_token:  "mock.jwt.token",
  user_id:     "mock-user-001",
  user_email:  "demo@example.com",
  user_role:   "ADMIN",
  tenant_id:   "mock-tenant-001",
  tenant_name: "Demo Organization",
};
const isMockEnvEnabled = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

/**
 * UserProfile Component — avatar bubble + dropdown with:
 *  • Settings link
 *  • Color mode cycle (dark → light)
 *  • Mock mode toggle (only when NEXT_PUBLIC_MOCK_MODE=true)
 *  • Logout / exit guest mode
 */
export function UserProfile({ inline = false, variant = "avatar" }: { inline?: boolean; variant?: "avatar" | "sidebar" }) {
  const { user, isGuest, logout } = useAuth();
  const { theme, setColorMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { t } = useLocalization();

  // Generate display name & initials
  const defaultName = user?.email?.split("@")[0] || (isGuest ? "Ospite" : "");
  const label = defaultName;
  const subtitle = user?.email || (isGuest ? "Account" : "");

  // ── Color mode state ─────────────────────────────────────────────────────
  // The live mode comes straight from ThemeContext, which already resolves the
  // user's personal choice (single canonical key) over the tenant Default Color
  // Mode — so this cycle button always reflects and drives the same synced
  // preference used by the landing toggle and the login panel.
  const colorMode: ColorMode = theme.colors.mode;

  const cycleColorMode = useCallback(() => {
    const next = MODE_CYCLE[(MODE_CYCLE.indexOf(colorMode) + 1) % MODE_CYCLE.length];
    setColorMode(next);
  }, [colorMode, setColorMode]);

  // ── Mock mode state ──────────────────────────────────────────────────────
  const [mockActive, setMockActive] = useState(false);
  useEffect(() => {
    setMockActive(localStorage.getItem(MOCK_LS_KEY) === "true");
  }, []);

  const toggleMock = useCallback(() => {
    const next = !mockActive;
    if (next) {
      localStorage.setItem(MOCK_LS_KEY, "true");
      Object.entries(MOCK_SESSION).forEach(([k, v]) => localStorage.setItem(k, v));
      localStorage.removeItem("guest_mode");
    } else {
      localStorage.removeItem(MOCK_LS_KEY);
      Object.keys(MOCK_SESSION).forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem("guest_mode");
    }
    window.location.reload();
  }, [mockActive]);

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
    <div className={`${inline ? "relative" : "fixed top-4 right-4 z-50"} ${variant === "sidebar" ? "w-full" : ""}`} ref={menuRef}>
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
            <span className="text-sm font-semibold leading-tight text-primary">
              {label}
            </span>
            <span className="truncate text-xs leading-tight text-secondary">
              Account
            </span>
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
        <div className={`${menuPosition} bg-foreground border border-border rounded-lg shadow-lg overflow-hidden fade-in z-50`}>
          {/* User Info */}
          <div className="p-4 border-b border-border">
            <p className="text-xs text-secondary">
              {isGuest ? t("auth.guestMode") : t("auth.loggedIn")}
            </p>
            <p className="text-sm font-medium text-primary truncate mt-1">
              {user?.email || t("auth.guest")}
            </p>
            {user?.role && (
              <p className="text-xs text-accent mt-2 capitalize">
                {user.role.toLowerCase()}
              </p>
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
              title={`Switch to ${MODE_CYCLE[(MODE_CYCLE.indexOf(colorMode) + 1) % MODE_CYCLE.length]} mode`}
            >
              <span className="flex items-center gap-3">
                {MODE_ICONS[colorMode]}
                <span>{MODE_LABELS[colorMode]} mode</span>
              </span>
              <span className="text-xs text-secondary/60">
                → {MODE_LABELS[MODE_CYCLE[(MODE_CYCLE.indexOf(colorMode) + 1) % MODE_CYCLE.length]]}
              </span>
            </button>

            {/* Mock mode toggle — only visible when env flag is set */}
            {isMockEnvEnabled && (
              <button
                onClick={toggleMock}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md text-sm transition-colors duration-200 ${
                  mockActive
                    ? "bg-accent/15 text-accent hover:bg-accent/25"
                    : "text-secondary hover:bg-background_alt hover:text-primary"
                }`}
                title={mockActive ? "Disable mock mode (reloads page)" : "Enable mock mode (reloads page)"}
              >
                <span className="flex items-center gap-3">
                  <FlaskConical size={15} />
                  <span>Mock mode</span>
                </span>
                <span
                  className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                    mockActive ? "bg-accent/20 text-accent" : "bg-secondary/20 text-secondary"
                  }`}
                >
                  {mockActive ? "ON" : "OFF"}
                </span>
              </button>
            )}

            {/* Logout */}
            <button
              onClick={() => { logout(); setIsOpen(false); }}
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
