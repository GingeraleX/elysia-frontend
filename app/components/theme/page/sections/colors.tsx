"use client";

import { useState } from "react";
import { IoColorPaletteOutline } from "react-icons/io5";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaletteTokens } from "@/app/types/theme";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
} from "@/app/components/configuration/setting-components";
import { AdvancedOverridesSection } from "../controls/advanced-overrides";
import { ColorPickerRow } from "../controls/color-picker-row";
import { Toggle } from "../controls/toggle";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Colors ───────────────────────────────────────────────────────────────────

export function ColorsSection({ theme, updateSection }: SectionProps) {
  const colors = theme.colors;
  const tr = useTr();
  const [modeTab, setModeTab] = useState<"dark" | "light">("dark");

  const set = (k: keyof typeof colors) => (v: string | boolean | null) =>
    updateSection("colors", { ...colors, [k]: v });

  // Editing a light-palette override
  const setLight = (k: keyof PaletteTokens) => (v: string | null) => {
    const base: PaletteTokens = colors.lightPalette ?? {
      brand: colors.brand,
      brandForeground: colors.brandForeground,
      surface: colors.surface,
      surfaceMuted: colors.surfaceMuted,
      accent: colors.accent,
      accentForeground: colors.accentForeground,
      destructive: colors.destructive,
      warning: colors.warning,
      border: colors.border,
      textPrimary: colors.textPrimary,
      textSecondary: colors.textSecondary,
      advancedOverrides: colors.advancedOverrides ?? null,
    };
    updateSection("colors", { ...colors, lightPalette: { ...base, [k]: v } });
  };

  const darkTokens: [keyof typeof colors, string, string, string, string][] = [
    [
      "brand",
      "settings.theme.col.brand",
      "Brand",
      "settings.theme.col.brandDesc",
      "Primary brand color → --accent (buttons, highlights)",
    ],
    [
      "brandForeground",
      "settings.theme.col.brandForeground",
      "Brand Foreground",
      "settings.theme.col.brandForegroundDesc",
      "Text/icon color ON brand surfaces → --accent-foreground",
    ],
    [
      "accent",
      "settings.theme.col.accent",
      "Accent",
      "settings.theme.col.accentDesc",
      "Secondary highlight → --highlight",
    ],
    [
      "accentForeground",
      "settings.theme.col.accentForeground",
      "Accent Foreground",
      "settings.theme.col.accentForegroundDesc",
      "Text/icon color ON accent surfaces → --highlight-foreground",
    ],
    [
      "surface",
      "settings.theme.col.surface",
      "Surface",
      "settings.theme.col.surfaceDesc",
      "Page background → --background  (panels auto-derive --foreground from this)",
    ],
    [
      "surfaceMuted",
      "settings.theme.col.surfaceMuted",
      "Surface Muted",
      "settings.theme.col.surfaceMutedDesc",
      "Sidebar / panel background → --background_alt",
    ],
    [
      "destructive",
      "settings.theme.col.destructive",
      "Destructive",
      "settings.theme.col.destructiveDesc",
      "Error / delete actions → --error, --destructive",
    ],
    [
      "warning",
      "settings.theme.col.warning",
      "Warning",
      "settings.theme.col.warningDesc",
      "Caution / warning indicators → --warning",
    ],
    [
      "border",
      "settings.theme.col.border",
      "Border",
      "settings.theme.col.borderDesc",
      "Default border color → --border",
    ],
  ];

  const resolvedMode = colors.mode;
  const isLight = resolvedMode === "light";

  const modeLabels: Record<string, string> = {
    dark: tr("settings.theme.col.modeDark", "Dark"),
    light: tr("settings.theme.col.modeLight", "Light"),
  };

  // Resolved light palette (with dark fallbacks)
  const lp = colors.lightPalette;
  const lightTokens: [keyof PaletteTokens, string, string, string, string][] = [
    [
      "brand",
      "settings.theme.col.brand",
      "Brand",
      "settings.theme.col.light.brandDesc",
      "Primary brand color in light mode",
    ],
    [
      "brandForeground",
      "settings.theme.col.brandForeground",
      "Brand Foreground",
      "settings.theme.col.light.brandForegroundDesc",
      "Text/icon color ON brand surfaces (light mode)",
    ],
    [
      "accent",
      "settings.theme.col.accent",
      "Accent",
      "settings.theme.col.light.accentDesc",
      "Secondary highlight in light mode",
    ],
    [
      "accentForeground",
      "settings.theme.col.accentForeground",
      "Accent Foreground",
      "settings.theme.col.light.accentForegroundDesc",
      "Text/icon color ON accent surfaces (light mode)",
    ],
    [
      "surface",
      "settings.theme.col.surface",
      "Surface",
      "settings.theme.col.light.surfaceDesc",
      "Page background in light mode",
    ],
    [
      "surfaceMuted",
      "settings.theme.col.surfaceMuted",
      "Surface Muted",
      "settings.theme.col.light.surfaceMutedDesc",
      "Panel/sidebar bg in light mode",
    ],
    [
      "destructive",
      "settings.theme.col.destructive",
      "Destructive",
      "settings.theme.col.light.destructiveDesc",
      "Error/delete in light mode",
    ],
    [
      "warning",
      "settings.theme.col.warning",
      "Warning",
      "settings.theme.col.light.warningDesc",
      "Warning indicators in light mode",
    ],
    [
      "border",
      "settings.theme.col.border",
      "Border",
      "settings.theme.col.light.borderDesc",
      "Default border in light mode",
    ],
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoColorPaletteOutline />}
        className="bg-accent"
        header={tr("settings.theme.col.header", "Color Palette")}
      />
      <SettingGroup>
        {/* Color Mode select */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.col.colorMode", "Default Color Mode")}
            description={tr(
              "settings.theme.col.colorModeDesc",
              "Light or dark for users who haven't picked their own",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select value={colors.mode} onValueChange={(v) => set("mode")(v)}>
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["dark", "light"] as const).map((m) => (
                  <SelectItem
                    key={m}
                    value={m}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {modeLabels[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {/* Dark / Light palette tabs */}
        <div className="flex gap-1 border-b border-foreground_alt pb-2 mb-1">
          {(["dark", "light"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setModeTab(tab)}
              className={`px-3 py-1 text-xs rounded-md border transition-colors ${
                modeTab === tab
                  ? "border-highlight text-highlight bg-highlight/10"
                  : "border-foreground text-secondary hover:text-primary"
              }`}
            >
              {tab === "dark"
                ? tr("settings.theme.col.darkPaletteTab", "🌙 Dark Palette")
                : tr("settings.theme.col.lightPaletteTab", "☀️ Light Palette")}
            </button>
          ))}
          {modeTab === "light" && lp && (
            <button
              type="button"
              onClick={() => updateSection("colors", { ...colors, lightPalette: null })}
              className="ml-auto text-xs text-secondary hover:text-error transition-colors"
            >
              {tr("settings.theme.col.clearLightOverrides", "Clear light overrides")}
            </button>
          )}
        </div>

        {/* Dark palette */}
        {modeTab === "dark" && (
          <>
            {darkTokens.map(([key, titleKey, titleFb, descKey, descFb]) => (
              <ColorPickerRow
                key={key}
                label={tr(titleKey, titleFb)}
                description={tr(descKey, descFb)}
                value={colors[key] as string}
                onChange={set(key)}
              />
            ))}
            {/* Text color overrides */}
            {(["textPrimary", "textSecondary"] as const).map((key) => {
              const autoValue = isLight
                ? key === "textPrimary"
                  ? "#141414"
                  : "#5c5c5c"
                : key === "textPrimary"
                  ? "#f2f2f2"
                  : "#808080";
              const label = key === "textPrimary" ? "Text Primary" : "Text Secondary";
              const desc =
                key === "textPrimary"
                  ? "Main body text → --primary"
                  : "Muted/hint text → --secondary";
              return (
                <ColorPickerRow
                  key={key}
                  label={tr(`settings.theme.col.${key}`, label)}
                  description={tr(`settings.theme.col.${key}Desc`, desc)}
                  value={(colors[key] as string | null) ?? ""}
                  autoValue={autoValue}
                  onChange={set(key)}
                  inputWidth="w-36"
                />
              );
            })}
            {/* Advanced derived overrides — dark palette */}
            <AdvancedOverridesSection
              overrides={colors.advancedOverrides}
              onChange={(ov) => updateSection("colors", { ...colors, advancedOverrides: ov })}
              isLight={false}
              tr={tr}
            />
          </>
        )}

        {/* Light palette */}
        {modeTab === "light" && (
          <>
            <p className="text-xs text-secondary -mt-1 mb-1">
              {tr(
                "settings.theme.col.light.intro",
                "These colors are used when the resolved color mode is light.",
              )}{" "}
              {!lp &&
                tr(
                  "settings.theme.col.light.inheritNote",
                  "Currently inheriting from Dark Palette — edit any color below to create an independent light palette.",
                )}
            </p>
            {lightTokens.map(([key, _titleKey, titleFb, descKey, descFb]) => {
              const darkFallback = colors[key] as string;
              const lightVal = lp ? (lp[key] as string) : darkFallback;
              return (
                <ColorPickerRow
                  key={key}
                  label={tr(_titleKey, titleFb)}
                  description={
                    tr(descKey, descFb) +
                    (!lp
                      ? ` (${tr("settings.theme.col.light.inherited", "inherited from dark")})`
                      : "")
                  }
                  value={lightVal}
                  onChange={setLight(key)}
                />
              );
            })}
            {/* Light text overrides */}
            {(["textPrimary", "textSecondary"] as const).map((key) => {
              const autoVal = key === "textPrimary" ? "#141414" : "#5c5c5c";
              const label = key === "textPrimary" ? "Text Primary" : "Text Secondary";
              const desc =
                key === "textPrimary"
                  ? "Main body text (light mode)"
                  : "Muted/hint text (light mode)";
              const lightVal = lp
                ? ((lp[key] as string | null) ?? "")
                : ((colors[key] as string | null) ?? "");
              return (
                <ColorPickerRow
                  key={key}
                  label={label}
                  description={desc}
                  value={lightVal}
                  autoValue={autoVal}
                  onChange={setLight(key)}
                  inputWidth="w-36"
                />
              );
            })}
            {/* Advanced derived overrides — light palette */}
            <AdvancedOverridesSection
              overrides={lp?.advancedOverrides}
              onChange={(ov) => {
                const base: PaletteTokens = lp ?? {
                  brand: colors.brand,
                  brandForeground: colors.brandForeground,
                  surface: colors.surface,
                  surfaceMuted: colors.surfaceMuted,
                  accent: colors.accent,
                  accentForeground: colors.accentForeground,
                  destructive: colors.destructive,
                  warning: colors.warning,
                  border: colors.border,
                  textPrimary: colors.textPrimary,
                  textSecondary: colors.textSecondary,
                };
                updateSection("colors", {
                  ...colors,
                  lightPalette: { ...base, advancedOverrides: ov },
                });
              }}
              isLight={true}
              tr={tr}
            />
          </>
        )}

        {/* Blob sync toggle */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.col.blobSync", "Blob Color Sync")}
            description={tr(
              "settings.theme.col.blobSyncDesc",
              "Auto-derive blob colors from Brand & Accent",
            )}
          />
          <div className="flex flex-1 items-center">
            <Toggle
              value={colors.blobSyncFromPalette}
              onChange={(v) => {
                // Keep colors flag and blob.colorSource in sync
                set("blobSyncFromPalette")(v);
                updateSection("blob", { ...theme.blob, colorSource: v ? "palette" : "custom" });
              }}
            />
          </div>
        </SettingItem>
      </SettingGroup>
    </SettingCard>
  );
}
