"use client";

import { SettingItem, SettingTitle } from "@/app/components/configuration/setting-components";

export function ColorPickerRow({
  label,
  description,
  value,
  autoValue,
  onChange,
  inputWidth,
}: {
  label: string;
  description: string;
  value: string;
  autoValue?: string;
  /** `null` clears the override and returns the token to automatic derivation. */
  onChange: (v: string | null) => void;
  inputWidth?: string;
}) {
  const isAuto = autoValue !== undefined;
  const displayColor = value || autoValue || "#000000";
  return (
    <SettingItem>
      <SettingTitle title={label} description={description} />
      <div className="flex flex-1 items-center gap-3">
        <div
          className="w-9 h-9 rounded-md border-2 border-foreground shrink-0 relative overflow-hidden cursor-pointer"
          style={{ backgroundColor: displayColor }}
        >
          <input
            type="color"
            value={displayColor}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
        </div>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value || (isAuto ? null : e.target.value))}
          placeholder={isAuto ? `auto (${autoValue})` : undefined}
          className={`${inputWidth ?? "w-28"} border-2 border-foreground rounded-md px-2 py-1.5 text-sm font-mono bg-background text-primary placeholder:text-secondary/60 focus:border-highlight focus:outline-none transition-colors`}
        />
        {isAuto && value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-secondary hover:text-primary transition-colors"
            title="Reset to auto"
          >
            auto
          </button>
        )}
      </div>
    </SettingItem>
  );
}
