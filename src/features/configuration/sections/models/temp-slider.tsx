"use client";

export function TempSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const presets = [0.0, 0.6, 0.7, 1.0, 1.5];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-secondary">{label}</span>
        <span className="text-xs font-mono text-primary w-8 text-right">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={200}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(parseInt(e.target.value, 10) / 100)}
        className="w-full h-[3px] rounded-full appearance-none cursor-pointer bg-foreground/20
          [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer
          [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3
          [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary"
      />
      <div className="flex gap-1">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`text-[10px] px-1.5 py-0.5 rounded border transition-all ${
              Math.abs(value - p) < 0.03
                ? "border-primary/50 bg-foreground/15 text-primary"
                : "border-foreground/25 text-secondary/60 hover:text-primary hover:border-foreground/50"
            }`}
          >
            {p.toFixed(1)}
          </button>
        ))}
      </div>
    </div>
  );
}
