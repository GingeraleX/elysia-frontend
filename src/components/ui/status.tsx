import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * StatusState — the things a part of the system can be.
 *
 * They are states, not colours. The element resolves them to tokens, so a
 * tenant that re-themes the application re-themes the states with it.
 */
export type StatusState = "ready" | "loading" | "warning" | "idle" | "inactive";

/**
 * The state classes, in one table.
 *
 * The table is exported so that a caller can reason about a state without
 * re-deriving it, and so that a test can pin the mapping without rendering.
 */
export const STATUS_STATES: Record<StatusState, string> = {
  ready: "bg-accent",
  loading: "bg-warning animate-pulse",
  warning: "bg-warning",
  idle: "bg-muted",
  inactive: "bg-muted opacity-40",
};

export interface StatusDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** What the dot reports. */
  state: StatusState;
  /** The words a reader hears instead of the colour. */
  label?: string;
}

/**
 * StatusDot — one part of the system, at a glance.
 *
 * The dot is how the application says "this is running" without a sentence.
 * It is drawn in the accent token when the thing is ready, in the warning
 * token while it is still waking up or when it finished with nothing to show,
 * and in the muted token when it is not running at all.
 */
const StatusDot = React.forwardRef<HTMLSpanElement, StatusDotProps>(
  ({ className, state, label, ...props }, ref) => (
    <span
      ref={ref}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
        STATUS_STATES[state],
        className,
      )}
      {...props}
    />
  ),
);
StatusDot.displayName = "StatusDot";

/**
 * The pill tones.
 *
 * A pill is a label with a frame around it, and the two tones are the ones
 * the application uses everywhere: the accent, for something that is on, and
 * the quiet one, for something that is merely reported.
 */
export const PILL_TONES = {
  accent: "border-accent/40 bg-accent/10 text-accent",
  muted: "border-border bg-background_alt text-secondary",
} as const;

export type PillTone = keyof typeof PILL_TONES;

export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** What the pill reports. */
  label: React.ReactNode;
  /** The optional icon that leads the pill. */
  icon?: React.ReactNode;
  /** The tone of the pill. */
  tone?: PillTone;
}

/**
 * StatusPill — a short, framed statement about the state of something.
 *
 * It is the badge the import page shows when a page is being read by a
 * vision model, and the badge the chat shows when a phase is running.
 */
const StatusPill = React.forwardRef<HTMLSpanElement, StatusPillProps>(
  ({ className, label, icon, tone = "muted", ...props }, ref) => (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
        PILL_TONES[tone],
        className,
      )}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {label}
    </span>
  ),
);
StatusPill.displayName = "StatusPill";

export { StatusDot, StatusPill };
