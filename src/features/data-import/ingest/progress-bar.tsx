"use client";

import { BsEye, BsEyeSlash } from "react-icons/bs";

// ─── Progress bar ─────────────────────────────────────────────────────────────
export function ProgressBar({
  percent,
  label,
  visionActive,
  visionOnLabel,
  visionOffLabel,
}: {
  percent: number;
  label: string;
  visionActive: boolean | null;
  visionOnLabel?: string;
  visionOffLabel?: string;
}) {
  const done = percent >= 100;
  return (
    <div style={{ marginTop: "12px" }}>
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <span className="text-sm font-semibold text-primary truncate">{label}</span>
        <div className="flex items-center gap-2 shrink-0">
          {/* Vision indicator — only shown while actively processing pages */}
          {visionActive !== null && (
            <span
              className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-all ${
                visionActive
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-foreground bg-background text-secondary"
              }`}
            >
              {visionActive ? <BsEye size={11} /> : <BsEyeSlash size={11} />}
              <span>{visionActive ? (visionOnLabel ?? "Vision") : (visionOffLabel ?? "Text")}</span>
            </span>
          )}
          <span className={`text-sm font-mono ${done ? "text-accent" : "text-highlight"}`}>
            {percent}%
          </span>
        </div>
      </div>
      <div className="w-full h-[3px] rounded-sm overflow-hidden bg-foreground">
        <div
          className={`h-full rounded-sm ${done ? "bg-gradient-to-r from-accent to-accent/60" : "bg-gradient-to-r from-highlight to-accent"}`}
          style={{
            width: `${percent}%`,
            boxShadow: done
              ? "0 0 10px hsl(var(--accent) / 0.4)"
              : "0 0 10px hsl(var(--highlight) / 0.4)",
            transition: "width 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
      </div>
    </div>
  );
}
