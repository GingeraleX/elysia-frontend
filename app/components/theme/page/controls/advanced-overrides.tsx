"use client";

import { useState } from "react";
import type { PaletteAdvancedOverrides } from "@/app/types/theme";
import { ColorPickerRow } from "./color-picker-row";
import { ADVANCED_OVERRIDE_FIELDS } from "../data/color-tokens";
import { type useTr } from "../use-tr";

/** Collapsible advanced overrides editor (foreground, foreground_alt, background_accent, background_error) */
export function AdvancedOverridesSection({
  overrides,
  onChange,
  isLight,
  tr,
}: {
  overrides: PaletteAdvancedOverrides | null | undefined;
  onChange: (ov: PaletteAdvancedOverrides | null) => void;
  isLight: boolean;
  tr: ReturnType<typeof useTr>;
}) {
  const [open, setOpen] = useState(false);

  const get = (k: keyof PaletteAdvancedOverrides): string => overrides?.[k] ?? "";
  const set = (k: keyof PaletteAdvancedOverrides) => (v: string | null) => {
    const base: PaletteAdvancedOverrides = overrides ?? {
      foreground: null,
      foregroundAlt: null,
      backgroundAccent: null,
      backgroundError: null,
    };
    const next: PaletteAdvancedOverrides = { ...base, [k]: v || null };
    const allNull = Object.values(next).every((x) => !x);
    onChange(allNull ? null : next);
  };

  const mode = isLight ? "light" : "dark";
  const fields = ADVANCED_OVERRIDE_FIELDS.map((field) => ({
    key: field.key,
    label: tr(field.titleKey, field.titleFallback),
    description: tr(field.descKey, field.descFallback[mode]),
    autoPreview: field.auto[mode],
  }));

  const hasAny = !!overrides && Object.values(overrides).some(Boolean);

  return (
    <div className="rounded-md border border-foreground overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-secondary hover:text-primary bg-background_alt hover:bg-foreground transition-colors"
      >
        <span className="flex items-center gap-2">
          <span>{open ? "▾" : "▸"}</span>
          <span>{tr("settings.theme.col.advancedTitle", "Advanced settings")}</span>
          {hasAny && (
            <span className="bg-accent/20 text-accent rounded px-1 py-0.5 text-[10px] font-semibold leading-none">
              {tr("settings.theme.col.advancedCustom", "customised")}
            </span>
          )}
        </span>
        <span className="text-secondary/60 text-[10px]">
          {tr("settings.theme.col.advancedHint", "derived vars")}
        </span>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-1 bg-background">
          <p className="text-xs text-secondary mb-2">
            {tr(
              "settings.theme.col.advancedDesc",
              "These variables are normally computed automatically from the base palette. Override them here for fine-grained control. Leave empty to restore automatic derivation.",
            )}
          </p>
          {fields.map(({ key, label, description, autoPreview }) => (
            <ColorPickerRow
              key={key}
              label={label}
              description={description}
              value={get(key)}
              autoValue={autoPreview}
              onChange={set(key)}
              inputWidth="w-36"
            />
          ))}
          {hasAny && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="mt-1 text-xs text-secondary hover:text-error transition-colors"
            >
              {tr("settings.theme.col.advancedReset", "Reset all to auto")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
