"use client";

import React, { useState, useRef, useEffect, useCallback, useContext } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";
import { LogOut, Settings, Sun, Moon } from "lucide-react";
import { at } from "@/lib/narrow";
import { initialsOf } from "@/lib/initials";
import { useLocalization } from "@/contexts/localization-context";
import { useTheme } from "@/features/theme/theme-context";
import { useProfileQuery } from "@/lib/queries/settings";
import { RouterContext } from "@/contexts/router-context";

// ── Color mode types & helpers ────────────────────────────────────────────────
type ColorMode = "dark" | "light";
const MODE_CYCLE: ColorMode[] = ["dark", "light"];
const MODE_ICONS: Record<ColorMode, React.ReactNode> = {
  dark: <Moon size={15} />,
  light: <Sun size={15} />,
};

/** The mode after `mode` in the cycle — the list is authored, so it is never short. */
const modeAfter = (mode: ColorMode): ColorMode =>
  at(MODE_CYCLE, (MODE_CYCLE.indexOf(mode) + 1) % MODE_CYCLE.length, "next colour mode");

/**
 * UserProfile Component — avatar bubble + glass card with:
 *  • Identity header: ringed avatar, email, role chip
 *  • Icon strip: color mode cycle, settings gear, logout
 * Each strip button is icon-only, so its localized tooltip is its label.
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
  const { changePage } = useContext(RouterContext);
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { t } = useLocalization();

  // The profile is the same cache the Settings › Profile page writes to, so an
  // uploaded avatar or edited name shows up here without a second fetch.
  const { data: profile } = useProfileQuery(user?.id);

  // Generate display name & initials
  const defaultName = user?.email?.split("@")[0] || (isGuest ? t("auth.guest") : "");
  const label = profile?.name?.trim() || defaultName;
  const avatarUrl = profile?.avatarUrl || null;

  // ── Color mode state ─────────────────────────────────────────────────────
  // The live mode comes straight from ThemeContext, which already resolves the
  // user's personal choice (single canonical key) over the tenant Default Color
  // Mode — so this cycle button always reflects and drives the same synced
  // preference used by the landing toggle and the login panel.
  const colorMode: ColorMode = theme.colors.mode;

  const cycleColorMode = useCallback(() => {
    setColorMode(modeAfter(colorMode));
  }, [colorMode, setColorMode]);

  const themeTooltip = t(colorMode === "dark" ? "nav.themeToLight" : "nav.themeToDark");
  const logoutLabel = isGuest ? t("auth.exitGuestMode") : t("auth.logout");

  // The gear is the Enviria way into Settings: that sidebar carries no
  // top-level row for it. The classic layout is the opposite — its row below
  // Data is the way in — so the card there offers no second door.
  const showSettingsGear = theme.layout.layoutPreset === "enviria";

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

  const initials = user ? initialsOf(label, user.email.substring(0, 2).toUpperCase()) : "GU";

  // The floating bubble is pinned to the bottom-right edge, so its menu opens
  // upward; the inline header avatar sits at the top, so its menu opens down.
  const menuPosition =
    variant === "sidebar"
      ? "absolute bottom-12 left-0 mb-1 w-full min-w-56"
      : inline
        ? "absolute top-11 right-0 mt-1 w-60"
        : "absolute bottom-11 right-0 mb-1 w-60";

  return (
    <div
      className={`${inline ? "relative" : "fixed bottom-4 right-4 z-50"} ${variant === "sidebar" ? "w-full" : ""}`}
      // The one stable name this element has: it is the floating bubble, and
      // a browser test has to be able to tell it from the inline avatar,
      // which carries the same account in the header.
      data-account-bubble={!inline && variant !== "sidebar" ? "" : undefined}
      ref={menuRef}
    >
      {/* Avatar Button */}
      {variant === "sidebar" ? (
        <button
          onClick={() => setIsOpen(!isOpen)}
          // The one stable name this element has: it is the account row in a
          // panel, and a browser test has to be able to tell it from the
          // floating bubble, which carries the same account on the page.
          data-account-row
          className="flex h-11 w-full items-center gap-3 rounded-md border border-border/60 bg-background_alt/20 px-2.5 text-left transition-colors hover:bg-foreground_alt"
          title={label}
        >
          <span className="flex shrink-0 items-center justify-center h-8 w-8 overflow-hidden rounded-full border border-accent/30 bg-gradient-to-br from-accent to-highlight font-semibold text-sm text-background">
            {avatarUrl ? (
              // Avatar is a data URL or tenant-supplied remote image — cannot use next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={label} className="h-full w-full object-cover" />
            ) : (
              initials
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold leading-tight text-primary">{label}</span>
            <span className="truncate text-xs leading-tight text-secondary">
              {isGuest ? t("auth.guestMode") : t("auth.account")}
            </span>
          </span>
        </button>
      ) : (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-9 h-9 overflow-hidden rounded-full bg-gradient-to-br from-accent to-highlight flex items-center justify-center text-background font-semibold text-sm hover:shadow-lg hover:shadow-accent/50 transition-all duration-300 cursor-pointer border border-accent/30 scale-100 hover:scale-105 active:scale-95"
          title={user ? user.email : t("auth.guestMode")}
        >
          {avatarUrl ? (
            // Avatar is a data URL or tenant-supplied remote image — cannot use next/image
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={label} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </button>
      )}

      {/* Glass card */}
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.12, ease: "easeOut" }}
          /* Opacity only: a transform hint would make the panel a backdrop
             root, so its blur would sample itself instead of the page (see
             the floating-ui note in globals.css). */
          className={`${menuPosition} surface-glass rounded-xl border border-border/60 shadow-lg backdrop-blur-xl overflow-hidden z-50`}
        >
          {/* Identity header */}
          <div className="flex items-center gap-3 border-b border-border/40 p-3">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
              style={{ background: "var(--grad-enviria)" }}
            >
              <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-background_alt text-sm font-semibold text-primary">
                {avatarUrl ? (
                  // Avatar is a data URL or tenant-supplied remote image — cannot use next/image
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt={label} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate font-mono-soft text-xs text-primary">
                {user?.email || t("auth.guest")}
              </span>
              {user?.role && (
                <span className="w-fit rounded border border-accent/30 bg-accent/10 px-1.5 font-mono-soft text-[10px] uppercase tracking-[0.18em] text-accent">
                  {user.role.toLowerCase()}
                </span>
              )}
            </span>
          </div>

          {/* Icon strip — the tooltip is each button's label */}
          <div className="flex items-center gap-1 p-1.5">
            <button
              onClick={cycleColorMode}
              title={themeTooltip}
              aria-label={themeTooltip}
              className="grid h-9 flex-1 place-items-center rounded-lg text-secondary transition-colors hover:bg-foreground_alt hover:text-primary"
            >
              {MODE_ICONS[colorMode]}
            </button>
            {user && showSettingsGear && (
              <button
                onClick={() => {
                  changePage("settings", { section: "profile" });
                  setIsOpen(false);
                }}
                title={t("nav.settings")}
                aria-label={t("nav.settings")}
                className="grid h-9 flex-1 place-items-center rounded-lg text-secondary transition-colors hover:bg-foreground_alt hover:text-primary"
              >
                <Settings size={15} />
              </button>
            )}
            <button
              onClick={() => {
                logout();
                setIsOpen(false);
              }}
              title={logoutLabel}
              aria-label={logoutLabel}
              className="grid h-9 flex-1 place-items-center rounded-lg text-error transition-colors hover:bg-background_error/20"
            >
              <LogOut size={15} />
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
