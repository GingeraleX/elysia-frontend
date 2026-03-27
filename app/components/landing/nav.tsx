"use client";

import { useEffect, useRef, useState } from "react";
import {
  useLocalization,
  SUPPORTED_LANGUAGES,
} from "@/app/components/contexts/localization-context";
import { useLocale } from "@/app/i18n/use-locale";
import { useTheme } from "@/app/components/theme/theme-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";

/* ────────────────────────────────────────────────────────────
   NAV
   ──────────────────────────────────────────────────────────── */

/* ────────────────────────────────────────────────────────────
   Dark / light toggle — icon only, no label. Flipping the mode
   re-runs writeToCssVars (through the ThemeContext effect), which
   swaps the palette for the theme's lightPalette, so the whole page —
   every bg-background / hsl(var(--accent)) surface — re-skins to the
   tenant's white-label light or dark colors. The choice goes through
   ThemeContext.setColorMode, the single canonical preference shared by
   the landing, the app shell and the login panel, so flipping it here
   is exactly equivalent to flipping it anywhere else and it persists
   across navigation. It deliberately never calls saveUserOverride,
   which would POST a theme row to the backend that an anonymous
   landing visitor has no business creating.
   ──────────────────────────────────────────────────────────── */
export function ThemeToggle() {
  const { t } = useLocalization();
  const { theme, setColorMode } = useTheme();
  const isLight = theme.colors.mode === "light";
  const toggle = () => setColorMode(isLight ? "dark" : "light");
  const label = isLight ? t("landing.themeToDark") : t("landing.themeToLight");

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="surface-glass flex h-8 w-8 items-center justify-center rounded-full text-secondary transition-colors hover:text-primary"
    >
      {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function Nav({
  brandName,
  logoUrl,
  onLogin,
}: {
  brandName: string;
  logoUrl: string;
  onLogin: () => void;
}) {
  const { t, prefs } = useLocalization();
  // The public switcher changes the document, not just this render: the URL,
  // <html lang>, the title and the hreflang cluster are all chosen on the
  // server, and only a navigation moves them together with the text.
  const { setLocale } = useLocale();

  /* One list, two renderings: the desktop pill and the mobile drawer read the
     same four anchors — numbered here so the drawer can show them editorially
     the way the rest of the page numbers its sections — so they never drift. */
  const links = [
    { href: "#manifesto", label: t("landing.navManifesto"), n: "01" },
    { href: "#platform", label: t("landing.navPlatform"), n: "02" },
    { href: "#use-cases", label: t("landing.navUseCases"), n: "03" },
    { href: "#cta", label: t("landing.navContacts"), n: "04" },
  ];

  /* Below md the section pill and the two CTAs don't fit beside the brand, so
     they collapse into a drawer hung off the hamburger. It's local state, not a
     route: opening it must not scroll, and it closes three ways — the toggle,
     Escape, and a pointer-down anywhere outside the bar. */
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [menuOpen]);

  // z-55: above the platform/CTA sections (z-50) so the bar survives them
  // scrolling past, and above the static blob stage (z-20). The frost lives on
  // an inner layer, NOT on <nav>: a backdrop-filter on the nav would make it a
  // backdrop root and silently kill the glass on both the language chip and the
  // drawer hanging below it — their own backdrop-filter would have nothing left
  // to sample. Keeping <nav> filter-free leaves the document root as their
  // backdrop, so the frost on all three is real.
  return (
    <nav ref={navRef} className="sticky top-0 z-[55] w-full border-b border-border/30">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-background/55 backdrop-blur-xl"
      />

      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4 lg:px-12">
        <div className="flex items-center gap-3">
          <Mark logoUrl={logoUrl} brandName={brandName} />
          <div className="flex flex-col leading-none">
            <span className="font-display-italic text-2xl text-primary">{brandName}</span>
            <span className="font-mono-soft text-[9px] uppercase tracking-[0.3em] text-secondary/70 mt-1">
              {t("landing.privateAIStudio")}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-1 rounded-full border border-border/40 bg-background_alt/60 px-2 py-1.5 backdrop-blur-md">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-mono-soft rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] text-secondary transition-colors hover:bg-foreground_alt/60 hover:text-primary"
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Dark / light — an icon-only glass chip, first in the group so it
              pairs with the language chip beside it (and, below md where the
              two CTAs hide, with the hamburger). It flips colors.mode, so the
              whole page re-skins to the tenant's white-label light or dark
              palette. See ThemeToggle. */}
          <ThemeToggle />

          {/* Language — a compact glass chip carrying just the code. The globe
              is gone: at this size it was decoration, and without it the chip
              reads as one of the page's glass surfaces (the same surface-glass
              the bento tiles and CTA stats wear) rather than a control bolted
              on. Both the trigger and its menu use that surface. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("landing.language")}
                className="surface-glass flex h-8 items-center rounded-full px-2.5 font-mono-soft text-[11px] uppercase tracking-[0.16em] text-secondary transition-colors hover:text-primary"
              >
                {prefs.language}
              </button>
            </DropdownMenuTrigger>
            {/* bg-transparent is load-bearing: it cancels the opaque
                bg-background_alt the Radix content ships with (twMerge
                dedupes the two bg utilities, which it cannot do against
                surface-glass), leaving the shared .surface-glass token —
                the exact glass the platform cards use — to paint the panel.
                z-[70] lifts this body-level portal clear of the z-[55] nav
                and the drawer hanging off it. The frost itself depends on the
                global [data-radix-popper-content-wrapper] rule in globals.css:
                Radix hangs this content off a wrapper carrying an inline
                will-change: transform (at devicePixelRatio >= 1.5), which makes
                it a backdrop root and would flatten the blur into a plain
                translucent panel. */}
            <DropdownMenuContent
              align="end"
              className="surface-glass z-[70] min-w-[150px] rounded-xl bg-transparent p-1.5"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <DropdownMenuItem
                  key={lang.value}
                  onClick={() => setLocale(lang.value)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm ${
                    lang.value === prefs.language ? "text-accent" : "text-primary"
                  }`}
                >
                  <span>{lang.nativeLabel}</span>
                  <span className="font-mono-soft text-[10px] uppercase tracking-[0.16em] text-secondary">
                    {lang.value}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="sm" className="hidden md:inline-flex" onClick={onLogin}>
            {t("landing.signIn")}
          </Button>
          <Button variant="accept" size="sm" className="hidden md:inline-flex" onClick={onLogin}>
            {t("landing.getStarted")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>

          {/* Hamburger — mobile only, in the same glass chip family as the
              language selector so the two sit together as a pair. */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t("landing.menu")}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            className="surface-glass flex h-8 w-8 items-center justify-center rounded-full text-secondary transition-colors hover:text-primary md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* The drawer. absolute (not fixed) so the sticky <nav> is its containing
          block and top-full drops it exactly under the bar, scrolling away with
          the page like everything else in the nav. Rendered only below md and
          only while open; a tap on any entry closes it and lets the anchor
          scroll the inner container to that section. */}
      {menuOpen && (
        <div id="landing-mobile-menu" className="absolute left-0 right-0 top-full md:hidden">
          <div className="mx-auto max-w-[1400px] px-6 pb-4 lg:px-12">
            {/* fade-in sits on the glass panel itself, never on an ancestor —
                an animated opacity/transform up the tree forms a backdrop root
                and silently kills this panel's backdrop-filter. Mirrors the
                language dropdown, whose content Radix animates directly. */}
            <div className="fade-in surface-glass rounded-2xl p-3">
              <div className="flex flex-col">
                {links.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="group flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-foreground_alt/50"
                  >
                    <span className="font-mono-soft text-[11px] tracking-[0.18em] text-secondary/60">
                      {l.n}
                    </span>
                    <span className="font-display-italic text-2xl text-primary">{l.label}</span>
                    <ArrowUpRight className="ml-auto h-4 w-4 text-secondary/50 transition-colors group-hover:text-accent" />
                  </a>
                ))}
              </div>

              <div className="my-2 h-px bg-border/40" />

              <div className="flex flex-col gap-2 px-1 pb-1">
                <Button
                  variant="ghost"
                  className="justify-start px-3 text-secondary hover:text-primary"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogin();
                  }}
                >
                  {t("landing.signIn")}
                </Button>
                <Button
                  variant="accept"
                  className="justify-between px-4"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogin();
                  }}
                >
                  {t("landing.getStarted")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

export function Mark({ logoUrl, brandName }: { logoUrl: string; brandName: string }) {
  return (
    <div className="relative grid h-10 w-10 place-items-center">
      <div
        aria-hidden
        className="absolute inset-0 rounded-xl opacity-80"
        style={{
          background: "linear-gradient(135deg, hsl(var(--accent)) 0%, hsl(var(--highlight)) 100%)",
        }}
      />
      <div className="absolute inset-[2px] rounded-[10px] bg-background_alt/90 backdrop-blur-md" />
      {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoUrl} alt={brandName} className="relative h-4 w-4" />
    </div>
  );
}
