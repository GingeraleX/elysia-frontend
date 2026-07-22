"use client";

import { IoCheckmark, IoGridOutline } from "react-icons/io5";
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
import { Toggle } from "../controls/toggle";
import {
  LAYOUT_PRESETS,
  SIDEBAR_ROW_SPACING_RANGE,
  SIDEBAR_WIDTH_RANGE,
  SPACING_DENSITIES,
} from "../data/layout-options";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Layout ───────────────────────────────────────────────────────────────────

/**
 * Named `layout-section` on purpose: Next reads any `layout.tsx` under `app/` as
 * a route layout and fails the production build when it exports a component
 * instead. Same reason as `data/layout-options.ts`.
 */
export function LayoutSection({ theme, updateSection }: SectionProps) {
  const layout = theme.layout;
  const tr = useTr();
  const set = <K extends keyof typeof layout>(k: K, v: (typeof layout)[K]) =>
    updateSection("layout", { ...layout, [k]: v });

  const layoutPresets = LAYOUT_PRESETS.map(
    ({ value, labelKey, labelFallback, descKey, descFallback, icon }) => ({
      value,
      label: tr(labelKey, labelFallback),
      desc: tr(descKey, descFallback),
      icon,
    }),
  );

  return (
    <Panel>
      <PanelHeader
        icon={<IoGridOutline />}
        iconClassName="bg-accent"
        title={tr("settings.theme.lay.header", "Layout & Spacing")}
      />
      <PanelBody>
        {/* Layout Preset Picker */}
        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.layoutPreset", "Layout Preset")}
            description={tr(
              "settings.theme.lay.layoutPresetDesc",
              "Overall visual layout style — applies to the shell, sidebar and backdrop",
            )}
          />
          <div className="flex flex-1 flex-col gap-2">
            <div className="flex gap-3">
              {layoutPresets.map((preset) => {
                const isActive = (layout.layoutPreset || "default") === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => set("layoutPreset", preset.value)}
                    className={`flex-1 max-w-[200px] flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer ${
                      isActive
                        ? "border-highlight bg-highlight/10 text-primary"
                        : "border-foreground/30 bg-background text-secondary hover:border-foreground/60 hover:text-primary"
                    }`}
                  >
                    <span className="text-2xl">{preset.icon}</span>
                    <span className="text-sm font-medium">{preset.label}</span>
                    <span className="text-[11px] text-secondary text-center leading-tight">
                      {preset.desc}
                    </span>
                    {isActive && (
                      <span className="flex items-center gap-1 text-[10px] text-highlight font-medium">
                        <IoCheckmark className="text-xs" />{" "}
                        {tr("settings.theme.lay.active", "Active")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.sidebarWidth", "Sidebar Width")}
            description={tr(
              "settings.theme.lay.sidebarWidthDesc",
              "Expanded sidebar width in pixels — independent of the base font size",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={SIDEBAR_WIDTH_RANGE.min}
              max={SIDEBAR_WIDTH_RANGE.max}
              step={SIDEBAR_WIDTH_RANGE.step}
              value={layout.sidebarWidthPx}
              onChange={(e) => set("sidebarWidthPx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={layout.sidebarWidthPx}
              min={SIDEBAR_WIDTH_RANGE.min}
              max={SIDEBAR_WIDTH_RANGE.max}
              step={SIDEBAR_WIDTH_RANGE.step}
              onChange={(v) => set("sidebarWidthPx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.sidebarRowSpacing", "Sidebar Row Spacing")}
            description={tr(
              "settings.theme.lay.sidebarRowSpacingDesc",
              "The space between the sidebar rows, in both layouts",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={SIDEBAR_ROW_SPACING_RANGE.min}
              max={SIDEBAR_ROW_SPACING_RANGE.max}
              step={SIDEBAR_ROW_SPACING_RANGE.step}
              value={layout.sidebarRowSpacingPx}
              onChange={(e) => set("sidebarRowSpacingPx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={layout.sidebarRowSpacingPx}
              min={SIDEBAR_ROW_SPACING_RANGE.min}
              max={SIDEBAR_ROW_SPACING_RANGE.max}
              step={SIDEBAR_ROW_SPACING_RANGE.step}
              onChange={(v) => set("sidebarRowSpacingPx", v)}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.lay.spacingDensity", "Spacing Density")}
            description={tr(
              "settings.theme.lay.spacingDensityDesc",
              "Padding and gap scale across the UI",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={layout.spacingDensity}
              onValueChange={(v) => set("spacingDensity", v as typeof layout.spacingDensity)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {SPACING_DENSITIES.map(({ value, labelKey, labelFallback }) => (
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

        {/* Only the Enviria layout has a sidebar that can start collapsed —
            the classic one is fixed, so the switch would be a setting for
            something the reader cannot see. */}
        {layout.layoutPreset === "enviria" && (
          <SettingItem>
            <SettingTitle
              title={tr("settings.theme.lay.sidebarCollapsed", "Start Sidebar Collapsed")}
              description={tr(
                "settings.theme.lay.sidebarCollapsedDesc",
                "Sidebar starts collapsed on every page load",
              )}
            />
            <div className="flex flex-1 items-center">
              <Toggle
                value={layout.sidebarCollapsedByDefault}
                onChange={(v) => set("sidebarCollapsedByDefault", v)}
              />
            </div>
          </SettingItem>
        )}
      </PanelBody>
    </Panel>
  );
}
