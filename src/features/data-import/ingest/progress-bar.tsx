"use client";

import { BsEye, BsEyeSlash } from "react-icons/bs";

import { StatusPill } from "@/components/ui/status";
import { cn } from "@/lib/utils";

/**
 * The progress of a run: what is happening, whether the pages are being read by
 * a vision model, and how far along it is.
 */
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
  visionOnLabel: string;
  visionOffLabel: string;
}) {
  const done = percent >= 100;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold text-primary">{label}</span>
        <div className="flex shrink-0 items-center gap-2">
          {/* Vision indicator — only shown while actively processing pages */}
          {visionActive !== null && (
            <StatusPill
              tone={visionActive ? "accent" : "muted"}
              icon={visionActive ? <BsEye size={11} /> : <BsEyeSlash size={11} />}
              label={visionActive ? visionOnLabel : visionOffLabel}
            />
          )}
          <span className={cn("font-mono text-sm", done ? "text-accent" : "text-highlight")}>
            {percent}%
          </span>
        </div>
      </div>
      <div className="h-[3px] w-full overflow-hidden rounded-sm bg-border">
        <div
          className={cn("h-full rounded-sm", done ? "bg-accent" : "bg-highlight")}
          style={{
            width: `${percent}%`,
            transition: "width 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
      </div>
    </div>
  );
}
