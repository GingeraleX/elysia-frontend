"use client";

// ── Context length selector ─────────────────────────────────────────────────
const CTX_OPTIONS = [
  { v: 2048, l: "2k" },
  { v: 4096, l: "4k" },
  { v: 8192, l: "8k" },
  { v: 16384, l: "16k" },
  { v: 32768, l: "32k" },
  { v: 65536, l: "64k" },
  { v: 131072, l: "128k" },
  { v: 262144, l: "256k" },
];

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
