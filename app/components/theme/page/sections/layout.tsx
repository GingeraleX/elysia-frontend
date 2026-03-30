"use client";

import { IoCheckmark, IoGridOutline } from "react-icons/io5";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
  SettingItem,
  SettingTitle,
} from "@/app/components/configuration/setting-components";
import { SliderValueInput } from "../controls/slider-value-input";
import { Toggle } from "../controls/toggle";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Layout ───────────────────────────────────────────────────────────────────

export function LayoutSection({ theme, updateSection }: SectionProps) {
  const layout = theme.layout;
  const tr = useTr();
  const set = <K extends keyof typeof layout>(k: K, v: (typeof layout)[K]) =>
    updateSection("layout", { ...layout, [k]: v });

  const densityLabels: Record<string, string> = {
    compact: tr("settings.theme.lay.opt.compact", "Compact"),
    default: tr("settings.theme.lay.opt.default", "Default"),
    comfortable: tr("settings.theme.lay.opt.comfortable", "Comfortable"),
  };

  const layoutPresets: {
    value: "default" | "enviria";
    label: string;
    desc: string;
    icon: string;
  }[] = [
    {
      value: "default",
      label: tr("settings.theme.lay.opt.layoutDefault", "Classic"),
      desc: tr(
        "settings.theme.lay.opt.layoutDefaultDesc",
        "Clean minimal layout with blob backdrop",
      ),
      icon: "\u25A1",
    },
    {
      value: "enviria",
      label: tr("settings.theme.lay.opt.layoutEnviria", "Enviria"),
      desc: tr(
        "settings.theme.lay.opt.layoutEnviriaDesc",
        "Cinematic violet gradients, glass sidebar, atmospheric grid",
      ),
      icon: "\u2728",
    },
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoGridOutline />}
        className="bg-accent"
        header={tr("settings.theme.lay.header", "Layout & Spacing")}
      />
      <SettingGroup>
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
                        <IoCheckmark className="text-xs" /> Active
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
            title={tr("settings.theme.lay.borderRadius", "Border Radius")}
            description={tr(
              "settings.theme.lay.borderRadiusDesc",
              "Corner radius applied to cards and inputs",
            )}
          />
          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={layout.borderRadiusBase}
              onChange={(e) => set("borderRadiusBase", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={layout.borderRadiusBase}
              min={0}
              max={16}
              step={1}
              onChange={(v) => set("borderRadiusBase", v)}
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
                {["compact", "default", "comfortable"].map((d) => (
                  <SelectItem
                    key={d}
                    value={d}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {densityLabels[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingItem>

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
      </SettingGroup>
    </SettingCard>
  );
}
