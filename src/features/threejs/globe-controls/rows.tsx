"use client";

/**
 * Sub-components for the globe controls panel.
 *
 * Every slider row in the panel had the same JSX: a label, a range
 * input with its own min/max/step, and a numeric readout that mirrors
 * the slider value. The label text is localized through a caller-
 * supplied translation function so the sub-component does not need to
 * know anything about the localization context. Extracted here so a
 * change to the row shape is one edit, not fifteen.
 *
 * Two rows do not mirror the raw number: the pixel-ratio cap formats it
 * and the frame cap explains what "60 or more" means. Those pass a
 * `readout` instead of getting their own copy of the row.
 *
 * `ColorRow` is the same pattern for the color-picker inputs and
 * their "transparent" toggle button. The transparent toggle only
 * appears for `backgroundColor` in the panel today, but keeping the
 * control generic means a future color field can opt in by passing
 * the extra prop.
 */
import type { ReactNode } from "react";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";

export interface SliderRowProps<K extends string> {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  /** Set when the slider is inert until a companion toggle turns the feature on. */
  disabled?: boolean;
  /** The GlobeSettings key this row writes; carried so a change is one call, not a lambda per row. */
  settingKey: K;
  /** What to show under the slider. Defaults to the raw value. */
  readout?: ReactNode;
}

/** A labelled range slider that writes a numeric setting through `onChange`. */
export function SliderRow<K extends string>({
  label,
  min,
  max,
  step,
  value,
  onChange,
  disabled,
  readout,
}: SliderRowProps<K>) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="range"
        min={String(min)}
        max={String(max)}
        step={String(step)}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
      <span className="text-xs text-gray-300">{readout ?? value}</span>
    </div>
  );
}

export interface ColorRowProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** When set, the row renders a toggle that switches the value between this sentinel and the actual color. */
  transparentSentinel?: string;
  /** Text of the transparent toggle button, when the toggle is shown. */
  transparentLabel?: string;
}

/**
 * A labelled color input, optionally paired with a "transparent"
 * toggle button. The `backgroundColor` field is the only current
 * caller that passes a sentinel; for other colors the row is just a
 * swatch and a label.
 */
export function ColorRow({
  label,
  value,
  onChange,
  transparentSentinel,
  transparentLabel,
}: ColorRowProps) {
  const isTransparent = transparentSentinel !== undefined && value === transparentSentinel;
  const swatch = (
    <Input
      type="color"
      value={isTransparent ? "#000000" : value || "#000000"}
      onChange={(e) => onChange(e.target.value)}
      disabled={isTransparent}
      className="w-full h-8"
    />
  );

  if (transparentSentinel === undefined || transparentLabel === undefined) {
    return (
      <div>
        <Label className="text-xs">{label}</Label>
        {swatch}
      </div>
    );
  }

  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        {swatch}
        <button
          type="button"
          onClick={() => onChange(isTransparent ? "#000000" : transparentSentinel)}
          className={`text-xs px-2 py-1 rounded border whitespace-nowrap ${isTransparent ? "bg-accent/20 border-accent text-accent" : "border-foreground text-secondary hover:text-primary"}`}
        >
          {isTransparent ? `✓ ${transparentLabel}` : transparentLabel}
        </button>
      </div>
    </div>
  );
}
