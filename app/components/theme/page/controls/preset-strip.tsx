"use client";

import { useState } from "react";
import { IoCheckmark } from "react-icons/io5";
import { MdAutoAwesome } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { BUILT_IN_PRESETS } from "@/app/components/theme/utils/theme-presets";
import type { TenantTheme } from "@/app/types/theme";
import { loadCustomPresets, saveCustomPresets, type CustomPreset } from "../presets";
import { useTr } from "../use-tr";

/**
 * The preset gallery: built-in identities, the visitor's own saved ones, and the
 * "save current" control.
 *
 * It owns the list and the highlight because both are display state — which chip
 * is lit is not part of the theme. Applying a preset is the page's business
 * (seven section writes through `updateSection`), so the strip only reports the
 * choice.
 */
export function PresetStrip({
  theme,
  onApply,
}: {
  theme: TenantTheme;
  onApply: (preset: CustomPreset) => void;
}) {
  const tr = useTr();
  // Derive the active preset from the live theme name so the highlighted preset
  // is correct on first render (not always "Default").
  const [activePresetName, setActivePresetName] = useState<string>(() => {
    const allNames = [
      ...BUILT_IN_PRESETS.map((p) => p.name),
      ...loadCustomPresets().map((p) => p.name),
    ];
    return allNames.includes(theme.name) ? theme.name : "Default";
  });
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>(loadCustomPresets);
  const [savePresetName, setSavePresetName] = useState("");
  const [showSaveInput, setShowSaveInput] = useState(false);

  function applyPreset(preset: CustomPreset) {
    setActivePresetName(preset.name);
    onApply(preset);
  }

  function handleSavePreset() {
    const name = savePresetName.trim();
    if (!name) return;
    const newPreset: CustomPreset = { ...theme, name };
    const updated = [...customPresets.filter((p) => p.name !== name), newPreset];
    saveCustomPresets(updated);
    setCustomPresets(updated);
    setActivePresetName(name);
    setSavePresetName("");
    setShowSaveInput(false);
  }

  function handleDeletePreset(name: string) {
    const updated = customPresets.filter((p) => p.name !== name);
    saveCustomPresets(updated);
    setCustomPresets(updated);
    if (activePresetName === name) setActivePresetName("");
  }

  return (
    <div className="w-full flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2 mr-1">
        <MdAutoAwesome className="text-secondary text-sm" />
        <span className="text-sm text-secondary font-medium">
          {tr("settings.theme.presets.gallery", "Presets")}
        </span>
      </div>

      {/* Built-in presets (read-only) */}
      {BUILT_IN_PRESETS.map((preset) => {
        const isActive = preset.name === activePresetName;
        return (
          <Button
            key={preset.name}
            variant="ghost"
            className={`h-7 px-3 text-xs border transition-colors ${
              isActive
                ? "border-highlight text-highlight bg-highlight/10"
                : "border-foreground text-secondary hover:text-primary hover:bg-background_alt"
            }`}
            onClick={() => applyPreset(preset)}
          >
            {isActive && <IoCheckmark className="mr-1 shrink-0" />}
            {preset.name}
          </Button>
        );
      })}

      {/* Custom presets (deletable) */}
      {customPresets.map((preset) => {
        const isActive = preset.name === activePresetName;
        return (
          <div key={preset.name} className="flex items-center">
            <Button
              variant="ghost"
              className={`h-7 px-3 text-xs border rounded-r-none transition-colors ${
                isActive
                  ? "border-accent text-accent bg-accent/10"
                  : "border-foreground text-secondary hover:text-primary hover:bg-background_alt"
              }`}
              onClick={() => applyPreset(preset)}
            >
              {isActive && <IoCheckmark className="mr-1 shrink-0" />}
              {preset.name}
            </Button>
            <button
              onClick={() => handleDeletePreset(preset.name)}
              className={`h-7 px-1.5 text-xs border border-l-0 rounded-r transition-colors ${
                isActive
                  ? "border-accent text-accent/60 hover:text-error hover:border-error"
                  : "border-foreground text-secondary/40 hover:text-error hover:border-error"
              }`}
              title="Delete preset"
            >
              ✕
            </button>
          </div>
        );
      })}

      {/* Save current as preset */}
      {showSaveInput ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={savePresetName}
            onChange={(e) => setSavePresetName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSavePreset();
              if (e.key === "Escape") setShowSaveInput(false);
            }}
            placeholder={tr("settings.theme.presets.saveNamePlaceholder", "Preset name…")}
            className="h-7 px-2 text-xs border border-foreground rounded-md bg-background text-primary placeholder:text-secondary focus:border-accent focus:outline-none"
          />
          <Button
            variant="ghost"
            className="h-7 px-2 text-xs border border-foreground"
            onClick={handleSavePreset}
          >
            {tr("general.save", "Save")}
          </Button>
          <Button
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => setShowSaveInput(false)}
          >
            ✕
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          className="h-7 px-3 text-xs border border-dashed border-foreground text-secondary hover:text-primary hover:border-accent/60 transition-colors"
          onClick={() => setShowSaveInput(true)}
        >
          + {tr("settings.theme.presets.saveCurrent", "Save current")}
        </Button>
      )}
    </div>
  );
}
