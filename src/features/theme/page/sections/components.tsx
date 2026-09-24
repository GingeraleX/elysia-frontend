"use client";

import { IoAppsOutline } from "react-icons/io5";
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
  BUTTON_ROUNDNESS_OPTIONS,
  CARD_ELEVATION_RANGE,
  CARD_RELIEF_RANGE,
  CARD_STYLE_OPTIONS,
  COMPONENT_TOGGLE_FIELDS,
} from "../data/components";
import { CARD_ELEVATION_DEFAULT, CARD_RELIEF_DEFAULT } from "@/domain/theme";
import { BORDER_RADIUS_RANGE } from "../data/layout-options";
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Components ───────────────────────────────────────────────────────────────

export function ComponentsSection({ theme, updateSection }: SectionProps) {
  const comp = theme.components;
  const layout = theme.layout;
  const tr = useTr();
  const set = <K extends keyof typeof comp>(k: K, v: (typeof comp)[K]) =>
    updateSection("components", { ...comp, [k]: v });

  const toggleItems = COMPONENT_TOGGLE_FIELDS;

  return (
    <Panel>
      <PanelHeader
        icon={<IoAppsOutline />}
        iconClassName="bg-accent"
        title={tr("settings.theme.comp.header", "Components")}
      />
      <PanelBody>
        {/* The radius is stored on the layout record (the backend mirrors it
            into --radius), but it shapes components, so it is edited here. */}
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
              min={BORDER_RADIUS_RANGE.min}
              max={BORDER_RADIUS_RANGE.max}
              step={BORDER_RADIUS_RANGE.step}
              value={layout.borderRadiusBase}
              onChange={(e) =>
                updateSection("layout", { ...layout, borderRadiusBase: Number(e.target.value) })
              }
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={layout.borderRadiusBase}
              min={BORDER_RADIUS_RANGE.min}
              max={BORDER_RADIUS_RANGE.max}
              step={BORDER_RADIUS_RANGE.step}
              onChange={(v) => updateSection("layout", { ...layout, borderRadiusBase: v })}
              format={(v) => `${v}px`}
              className="text-sm text-secondary w-10 text-right"
            />
          </div>
        </SettingItem>

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.comp.buttonRoundness", "Button Roundness")}
            description={tr(
              "settings.theme.comp.buttonRoundnessDesc",
              "Corner shape applied to all buttons",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={comp.buttonRoundness}
              onValueChange={(v) => set("buttonRoundness", v as typeof comp.buttonRoundness)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {BUTTON_ROUNDNESS_OPTIONS.map(({ value, labelKey, labelFallback }) => (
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

        <SettingItem>
          <SettingTitle
            title={tr("settings.theme.comp.cardStyle", "Card Style")}
            description={tr(
              "settings.theme.comp.cardStyleDesc",
              "Visual treatment of card components",
            )}
          />
          <div className="flex flex-1 items-center">
            <Select
              value={comp.cardStyle}
              onValueChange={(v) => set("cardStyle", v as typeof comp.cardStyle)}
            >
              <SelectTrigger className="w-full max-w-xs border-2 border-foreground bg-background text-primary hover:border-highlight focus:ring-0 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {CARD_STYLE_OPTIONS.map(({ value, labelKey, labelFallback }) => (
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

        {comp.cardStyle === "elevated" && (
          <SettingItem>
            <SettingTitle
              title={tr("settings.theme.comp.cardElevation", "Elevation Intensity")}
              description={tr(
                "settings.theme.comp.cardElevationDesc",
                "Depth of the raised surfaces — 0 is flat, 100 is dramatic",
              )}
            />
            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={CARD_ELEVATION_RANGE.min}
                max={CARD_ELEVATION_RANGE.max}
                step={CARD_ELEVATION_RANGE.step}
                value={comp.cardElevationIntensity ?? CARD_ELEVATION_DEFAULT}
                onChange={(e) => set("cardElevationIntensity", Number(e.target.value))}
                className="flex-1 max-w-xs accent-highlight"
              />
              <SliderValueInput
                value={comp.cardElevationIntensity ?? CARD_ELEVATION_DEFAULT}
                min={CARD_ELEVATION_RANGE.min}
                max={CARD_ELEVATION_RANGE.max}
                step={CARD_ELEVATION_RANGE.step}
                onChange={(v) => set("cardElevationIntensity", v)}
                format={(v) => `${v}`}
                className="text-sm text-secondary w-8 text-right"
              />
            </div>
          </SettingItem>
        )}

        {comp.cardStyle === "soft" && (
          <SettingItem>
            <SettingTitle
              title={tr("settings.theme.comp.cardRelief", "Relief Intensity")}
              description={tr(
                "settings.theme.comp.cardReliefDesc",
                "From -10 (pressed into the page) to +10 (raised out of it) — 0 is flat",
              )}
            />
            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={CARD_RELIEF_RANGE.min}
                max={CARD_RELIEF_RANGE.max}
                step={CARD_RELIEF_RANGE.step}
                value={comp.cardReliefIntensity ?? CARD_RELIEF_DEFAULT}
                onChange={(e) => set("cardReliefIntensity", Number(e.target.value))}
                className="flex-1 max-w-xs accent-highlight"
              />
              <SliderValueInput
                value={comp.cardReliefIntensity ?? CARD_RELIEF_DEFAULT}
                min={CARD_RELIEF_RANGE.min}
                max={CARD_RELIEF_RANGE.max}
                step={CARD_RELIEF_RANGE.step}
                onChange={(v) => set("cardReliefIntensity", v)}
                format={(v) => (v > 0 ? `+${v}` : `${v}`)}
                className="text-sm text-secondary w-10 text-right"
              />
            </div>
          </SettingItem>
        )}

        {toggleItems.map(({ key, titleKey, titleFallback, descKey, descFallback }) => (
          <SettingItem key={key}>
            <SettingTitle
              title={tr(titleKey, titleFallback)}
              description={tr(descKey, descFallback)}
            />
            <div className="flex flex-1 items-center">
              <Toggle value={comp[key]} onChange={(v) => set(key, v)} />
            </div>
          </SettingItem>
        ))}
      </PanelBody>
    </Panel>
  );
}
