"use client";

"use client";

import { CTX_OPTIONS } from "./data/model-defaults";

// ── Context length selector ─────────────────────────────────────────────────

export function CtxSelector({
  label,
  value,
  maxCtx,
  defaultCtx,
  kvPerKToken,
  onChange,
}: {
  label: string;
  value: number;
  maxCtx: number;
  defaultCtx?: number;
  kvPerKToken?: number;
  onChange: (v: number) => void;
}) {
  const kvGb = kvPerKToken ? kvPerKToken * (value / 1000) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-secondary">{label}</span>
        <span className="text-xs font-mono text-primary">
          {value >= 1024 ? `${(value / 1024).toFixed(0)}k` : value}
          {kvGb > 0.05 && (
            <span className="text-secondary opacity-50 ml-1.5">
              +{kvGb < 1 ? `${Math.round(kvGb * 1024)} MB` : `${kvGb.toFixed(1)} GB`} KV
            </span>
          )}
        </span>
      </div>
      <div className="flex gap-1 flex-wrap">
        {CTX_OPTIONS.filter((o) => o.v <= maxCtx * 1.05).map(({ v, l }) => {
          const isDefault = defaultCtx !== undefined && v === defaultCtx;
          return (
            <button
              key={v}
              type="button"
              onClick={() => onChange(v)}
              className={`text-[10px] px-2 py-0.5 rounded border transition-all ${
                value === v
                  ? "border-primary/50 bg-foreground/15 text-primary"
                  : isDefault
                    ? "border-foreground/35 text-secondary/80 hover:text-primary hover:border-foreground/50"
                    : "border-foreground/25 text-secondary/60 hover:text-primary hover:border-foreground/50"
              }`}
            >
              {l}
              {isDefault && " ★"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
