import * as React from "react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** The optional icon that leads the empty state. */
  icon?: React.ReactNode;
  /** The headline: what is missing. */
  title: React.ReactNode;
  /** The optional explanation: what to do about it. */
  description?: React.ReactNode;
}

/**
 * EmptyState — what the application shows when there is nothing to show.
 *
 * A workspace with no data, a dashboard with no sources and an owner page
 * the reader may not open are three different absences, and they used to be
 * three different boxes — one of them drawn with a palette of greys that no
 * other surface in the application uses. They are one element now: an icon, a
 * headline, an explanation and an action.
 */
const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, icon, title, description, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border border-border/50 bg-background_alt/30 px-5 py-6 text-center",
        className,
      )}
      {...props}
    >
      {icon && <div className="text-accent">{icon}</div>}
      <p className="text-sm font-medium text-primary">{title}</p>
      {description && <p className="text-xs leading-relaxed text-secondary/80">{description}</p>}
      {children && <div className="mt-1">{children}</div>}
    </div>
  ),
);
EmptyState.displayName = "EmptyState";

export interface EmptyStateStepsProps extends React.HTMLAttributes<HTMLOListElement> {
  /** The steps, in the order the reader has to take them. */
  items: readonly React.ReactNode[];
}

/**
 * The ordered steps of a longer explanation.
 *
 * It is a separate element because a caller that has no steps should not have
 * to pass an empty list, and because the numbering is the point: the reader is
 * told what to do first, then what to do next.
 */
const EmptyStateSteps = React.forwardRef<HTMLOListElement, EmptyStateStepsProps>(
  ({ className, items, ...props }, ref) => (
    <ol ref={ref} className={cn("flex flex-col gap-2.5 text-left", className)} {...props}>
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-2.5">
          <span className="mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border border-accent/40 text-[9.5px] font-semibold text-accent">
            {index + 1}
          </span>
          <span className="text-xs leading-snug text-secondary">{item}</span>
        </li>
      ))}
    </ol>
  ),
);
EmptyStateSteps.displayName = "EmptyStateSteps";

export { EmptyState, EmptyStateSteps };
