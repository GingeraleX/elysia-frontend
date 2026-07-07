"use client";

import { IoTextOutline } from "react-icons/io5";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../components/ui/select";
import { SettingItem, SettingTitle } from "@/features/configuration/setting-components";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { SliderValueInput } from "../controls/slider-value-input";
import {
  BASE_FONT_SIZE_RANGE,
  FONT_OPTIONS,
  HEADING_SCALE_RANGE,
  MONO_FONT_OPTIONS,
  SIDEBAR_BRAND_RANGE,
  SIDEBAR_EYEBROW_RANGE,
} from "../data/typography";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Typography ───────────────────────────────────────────────────────────────

export function TypographySection({ theme, updateSection }: SectionProps) {
  const typo = theme.typography;
  const tr = useTr();
  const set = <K extends keyof typeof typo>(k: K, v: (typeof typo)[K]) =>
    updateSection("typography", { ...typo, [k]: v });

  // Radix only portals the selected item's text into the trigger once the list
  // has been opened, so a bare <SelectValue /> paints empty on first load. Feed
  // it the resolved label explicitly; the fallback also covers a draft whose
  // literal predates the current option list.
  const fontOption = FONT_OPTIONS.find((o) => o.value === typo.fontFamily);
  const monoOption = MONO_FONT_OPTIONS.find((o) => o.value === typo.monoFontFamily);
  const fontLabel = fontOption
    ? tr(fontOption.labelKey, fontOption.labelFallback)
    : tr("settings.theme.typo.opt.system", "System");
  const monoLabel = monoOption
    ? tr(monoOption.labelKey, monoOption.labelFallback)
    : tr("settings.theme.typo.opt.system", "System");

  return (
    <Panel>
      <PanelHeader
        icon={<IoTextOutline />}
        iconClassName="bg-accent"
        title={tr("settings.theme.typo.header", "Typography")}
      />
      <PanelBody>
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.fontFamily", "Font Family")}
            description={tr("settings.theme.typo.fontFamilyDesc", "Base UI typeface")}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={typo.fontFamily}
              onValueChange={(v) => set("fontFamily", v as typeof typo.fontFamily)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue placeholder={fontLabel}>{fontLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {FONT_OPTIONS.map(({ value, labelKey, labelFallback }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {tr(labelKey, labelFallback)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {typo.fontFamily === "custom" && (
          <>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.customFontUrl", "Custom Font URL")}
                description={tr(
                  "settings.theme.typo.customFontUrlDesc",
                  "Google Fonts CSS URL or self-hosted stylesheet (e.g. https://fonts.googleapis.com/css2?family=Raleway)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customFontUrl ?? ""}
                  onChange={(e) => set("customFontUrl", e.target.value || null)}
                  placeholder="https://fonts.googleapis.com/css2?family=Raleway…"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.fontFamilyName", "Font Family Name")}
                description={tr(
                  "settings.theme.typo.fontFamilyNameDesc",
                  "Exact font-family name to apply (e.g. Raleway, Roboto, My Custom Font)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customFontFamily ?? ""}
                  onChange={(e) => set("customFontFamily", e.target.value || null)}
                  placeholder="Raleway"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
          </>
        )}

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.baseFontSize", "Base Font Size")}
            description={tr("settings.theme.typo.baseFontSizeDesc", "Scales all body text")}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={BASE_FONT_SIZE_RANGE.min}
              max={BASE_FONT_SIZE_RANGE.max}
              step={BASE_FONT_SIZE_RANGE.step}
              value={typo.baseFontSizePx}
              onChange={(e) => set("baseFontSizePx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.baseFontSizePx}
              min={BASE_FONT_SIZE_RANGE.min}
              max={BASE_FONT_SIZE_RANGE.max}
              step={BASE_FONT_SIZE_RANGE.step}
              onChange={(v) => set("baseFontSizePx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.headingScale", "Heading Scale")}
            description={tr(
              "settings.theme.typo.headingScaleDesc",
              "Type scale ratio between heading levels",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={HEADING_SCALE_RANGE.min}
              max={HEADING_SCALE_RANGE.max}
              step={HEADING_SCALE_RANGE.step}
              value={typo.headingScaleRatio}
              onChange={(e) => set("headingScaleRatio", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.headingScaleRatio}
              min={HEADING_SCALE_RANGE.min}
              max={HEADING_SCALE_RANGE.max}
              step={HEADING_SCALE_RANGE.step}
              onChange={(v) => set("headingScaleRatio", v)}
              format={(v) => `${v.toFixed(2)}×`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.sidebarEyebrow", "Sidebar Group Title Size")}
            description={tr(
              "settings.theme.typo.sidebarEyebrowDesc",
              "Size of the WORKSPACE / TOOLS overlines and the classic group headings",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={SIDEBAR_EYEBROW_RANGE.min}
              max={SIDEBAR_EYEBROW_RANGE.max}
              step={SIDEBAR_EYEBROW_RANGE.step}
              value={typo.sidebarEyebrowSizePx}
              onChange={(e) => set("sidebarEyebrowSizePx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.sidebarEyebrowSizePx}
              min={SIDEBAR_EYEBROW_RANGE.min}
              max={SIDEBAR_EYEBROW_RANGE.max}
              step={SIDEBAR_EYEBROW_RANGE.step}
              onChange={(v) => set("sidebarEyebrowSizePx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.sidebarBrand", "Sidebar Brand Size")}
            description={tr(
              "settings.theme.typo.sidebarBrandDesc",
              "Size of the wordmark at the top of the sidebar",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={SIDEBAR_BRAND_RANGE.min}
              max={SIDEBAR_BRAND_RANGE.max}
              step={SIDEBAR_BRAND_RANGE.step}
              value={typo.sidebarBrandSizePx}
              onChange={(e) => set("sidebarBrandSizePx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.sidebarBrandSizePx}
              min={SIDEBAR_BRAND_RANGE.min}
              max={SIDEBAR_BRAND_RANGE.max}
              step={SIDEBAR_BRAND_RANGE.step}
              onChange={(v) => set("sidebarBrandSizePx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.typo.monoFont", "Mono Font")}
            description={tr("settings.theme.typo.monoFontDesc", "Code and data display font")}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={typo.monoFontFamily}
              onValueChange={(v) => set("monoFontFamily", v as typeof typo.monoFontFamily)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue placeholder={monoLabel}>{monoLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {MONO_FONT_OPTIONS.map(({ value, labelKey, labelFallback }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    className="text-primary hover:bg-accent cursor-pointer"
                  >
                    {tr(labelKey, labelFallback)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

        {typo.monoFontFamily === "custom" && (
          <>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.monoFontUrl", "Custom Mono Font URL")}
                description={tr(
                  "settings.theme.typo.monoFontUrlDesc",
                  "Google Fonts CSS URL or self-hosted stylesheet for the monospace font",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customMonoFontUrl ?? ""}
                  onChange={(e) => set("customMonoFontUrl", e.target.value || null)}
                  placeholder="https://fonts.googleapis.com/css2?family=JetBrains+Mono…"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
            <SettingItem>
              <SettingTitle
                title={tr("settings.theme.typo.monoFontName", "Mono Font Family Name")}
                description={tr(
                  "settings.theme.typo.monoFontNameDesc",
                  "Exact font-family name (e.g. JetBrains Mono)",
                )}
              />
              <div className="flex flex-1 items-center">
                <input
                  value={typo.customMonoFontFamily ?? ""}
                  onChange={(e) => set("customMonoFontFamily", e.target.value || null)}
                  placeholder="JetBrains Mono"
                  className="w-full max-w-sm border-2 border-foreground rounded-md px-3 py-2 text-sm bg-background text-primary placeholder:text-secondary focus:border-highlight focus:outline-none transition-colors"
                />
              </div>
            </SettingItem>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
