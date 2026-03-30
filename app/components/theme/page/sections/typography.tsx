"use client";

import { IoTextOutline } from "react-icons/io5";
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
import type { SectionProps } from "../types";
import { useTr } from "../use-tr";

// ─── Typography ───────────────────────────────────────────────────────────────

export function TypographySection({ theme, updateSection }: SectionProps) {
  const typo = theme.typography;
  const tr = useTr();
  const set = <K extends keyof typeof typo>(k: K, v: (typeof typo)[K]) =>
    updateSection("typography", { ...typo, [k]: v });

  return (
    <SettingCard>
      <SettingHeader
        icon={<IoTextOutline />}
        className="bg-accent"
        header={tr("settings.theme.typo.header", "Typography")}
      />
      <SettingGroup>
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
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["system", "inter", "geist", "custom"] as const).map((f) => (
                  <SelectItem
                    key={f}
                    value={f}
                    className="text-primary hover:bg-accent cursor-pointer capitalize"
                  >
                    {tr(`settings.theme.typo.opt.${f}`, f.charAt(0).toUpperCase() + f.slice(1))}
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
              min={12}
              max={20}
              step={1}
              value={typo.baseFontSizePx}
              onChange={(e) => set("baseFontSizePx", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.baseFontSizePx}
              min={12}
              max={20}
              step={1}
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
              min={1.1}
              max={1.5}
              step={0.05}
              value={typo.headingScaleRatio}
              onChange={(e) => set("headingScaleRatio", Number(e.target.value))}
              className="flex-1 max-w-xs accent-highlight"
            />
            <SliderValueInput
              value={typo.headingScaleRatio}
              min={1.1}
              max={1.5}
              step={0.05}
              onChange={(v) => set("headingScaleRatio", v)}
              format={(v) => `${v.toFixed(2)}×`}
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
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-foreground">
                {(["system", "geist-mono", "fira-code", "custom"] as const).map((f) => (
                  <SelectItem
                    key={f}
                    value={f}
                    className="text-primary hover:bg-accent cursor-pointer"
                  >
                    {f === "geist-mono"
                      ? tr("settings.theme.typo.opt.geistMono", "Geist Mono")
                      : f === "fira-code"
                        ? tr("settings.theme.typo.opt.firaCode", "Fira Code")
                        : tr(
                            `settings.theme.typo.opt.${f}`,
                            f.charAt(0).toUpperCase() + f.slice(1),
                          )}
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
      </SettingGroup>
    </SettingCard>
  );
}
