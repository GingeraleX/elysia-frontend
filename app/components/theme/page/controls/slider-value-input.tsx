"use client";

import { useState } from "react";
import { commitSliderValue } from "./slider-value";

// ─── SliderValueInput — editable number display, visually identical to <span> ─

export function SliderValueInput({
  value,
  min,
  max,
  step,
  onChange,
  format,
  className,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  className: string;
}) {
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState("");

  const startEdit = () => {
    setRaw(String(value));
    setEditing(true);
  };
  const commit = () => {
    const next = commitSliderValue(raw, min, max);
    if (next !== null) onChange(next);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min={min}
        max={max}
        step={step}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        className={
          className +
          " bg-transparent border-none outline-none p-0 m-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        }
      />
    );
  }
  return (
    <span
      className={className}
      onClick={startEdit}
      title="Click to type a value"
      style={{ cursor: "text" }}
    >
      {format(value)}
    </span>
  );
}
