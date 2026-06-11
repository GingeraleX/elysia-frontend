"use client";

/**
 * LoadingIndicator — the app's only loading style.
 *
 * It used to have six: a ring spinner, two ring-plus-text screens, glowing
 * text in four places, two separate dot animations and a fixed bottom-right
 * status dot. Everything that said "this is being fetched" now says it the
 * same way — the `shine` text the product already used for its page
 * transitions. `size` changes the type scale and `layout` the container; there
 * is no variant that changes the look, which is the point.
 */

import { useLocalization } from "@/contexts/localization-context";
import { cn } from "@/lib/utils";

export type LoadingSize = "xs" | "sm" | "md" | "lg";

/**
 * - `inline` — sits in a line of other content (a row label, a card footer).
 * - `pane`  — fills and centres inside the region that is being fetched.
 * - `screen` — the whole viewport, before the shell has anything to show.
 */
export type LoadingLayout = "inline" | "pane" | "screen";

export interface LoadingIndicatorProps {
  /** What is being waited for. Omit for the generic localized "Loading…". */
  label?: string;
  size?: LoadingSize;
  layout?: LoadingLayout;
  className?: string;
}

const SIZE_CLASSES: Record<LoadingSize, string> = {
  xs: "text-[11px]",
  sm: "text-[12.5px]",
  md: "text-sm",
  lg: "text-lg",
};

const LAYOUT_CLASSES: Record<Exclude<LoadingLayout, "inline">, string> = {
  pane: "flex h-full w-full items-center justify-center",
  screen:
    "fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-md fade-in",
};

export function LoadingIndicator({
  label,
  size = "md",
  layout = "inline",
  className,
}: LoadingIndicatorProps) {
  const { t } = useLocalization();

  const text = (
    // A span rather than a p: the indicator also sits inside rows, labels and
    // buttons, where a block element would be invalid nesting or break layout.
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "shine font-medium text-primary",
        SIZE_CLASSES[size],
        layout === "inline" && className,
      )}
    >
      {label ?? t("general.loading")}
    </span>
  );

  if (layout === "inline") return text;
  return <div className={cn(LAYOUT_CLASSES[layout], className)}>{text}</div>;
}
