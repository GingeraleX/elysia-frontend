"use client";

import { IoAppsOutline } from "react-icons/io5";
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

// ─── Components ───────────────────────────────────────────────────────────────

export function ComponentsSection({ theme, updateSection }: SectionProps) {
  const comp = theme.components;
  const tr = useTr();
  const set = <K extends keyof typeof comp>(k: K, v: (typeof comp)[K]) =>
    updateSection("components", { ...comp, [k]: v });

  const toggleItems: [keyof typeof comp, string, string, string, string][] = [
    [
      "animationsEnabled",
      "settings.theme.comp.animations",
      "Animations",
      "settings.theme.comp.animationsDesc",
      "Enable UI motion and transitions",
    ],
    [
      "reducedMotion",
      "settings.theme.comp.reduceMotion",
      "Reduce Motion",
      "settings.theme.comp.reduceMotionDesc",
      "Accessibility override — minimize movement",
    ],
    [
      "showBlobInSidebar",
      "settings.theme.comp.blobSidebar",
      "Blob in Sidebar",
      "settings.theme.comp.blobSidebarDesc",
      "3D sphere widget in the sidebar footer",
    ],
    [
      "showBlobOnLogin",
      "settings.theme.comp.blobLogin",
      "Blob on Login page",
      "settings.theme.comp.blobLoginDesc",
      "Full-screen blob backdrop on the login/landing page",
    ],
    [
      "showBlobInBackground",
      "settings.theme.comp.blobBackground",
      "App-wide Ambient Blob",
      "settings.theme.comp.blobBackgroundDesc",
      "Very subtle blob at 20% opacity layered behind every page of the app shell",
    ],
    [
      "showBlobInChat",
      "settings.theme.comp.blobChat",
      "Chat Empty-State Blob",
      "settings.theme.comp.blobChatDesc",
      "Large centred blob shown in the chat area before the first message is sent",
    ],
  ];

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoAppsOutline />}
        className="bg-accent"
        header={tr("settings.theme.comp.header", "Components")}
      />
      <SettingGroup>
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
                {["sharp", "rounded", "pill"].map((v) => (
                  <SelectItem
                    key={v}
                    value={v}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {v}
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
                {(["flat", "elevated", "outlined"] as const).map((v) => (
                  <SelectItem
                    key={v}
                    value={v}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {tr(`settings.theme.comp.opt.${v}`, v.charAt(0).toUpperCase() + v.slice(1))}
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
                "Shadow depth for elevated cards — 0 is flat, 100 is dramatic",
              )}
            />
            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={comp.cardElevationIntensity ?? 50}
                onChange={(e) => set("cardElevationIntensity", Number(e.target.value))}
                className="flex-1 max-w-xs accent-highlight"
              />
              <SliderValueInput
                value={comp.cardElevationIntensity ?? 50}
                min={0}
                max={100}
                step={5}
                onChange={(v) => set("cardElevationIntensity", v)}
                format={(v) => `${v}`}
                className="text-sm text-secondary w-8 text-right"
              />
            </div>
          </SettingItem>
        )}

        {toggleItems.map(([key, titleKey, titleFb, descKey, descFb]) => (
          <SettingItem key={key}>
            <SettingTitle title={tr(titleKey, titleFb)} description={tr(descKey, descFb)} />
            <div className="flex flex-1 items-center">
              <Toggle
                value={comp[key] as boolean}
                onChange={(v) => set(key, v as (typeof comp)[typeof key])}
              />
            </div>
          </SettingItem>
        ))}
      </SettingGroup>
    </SettingCard>
  );
}
