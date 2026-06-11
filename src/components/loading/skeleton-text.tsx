/**
 * SkeletonText — the placeholder for text that has not arrived.
 *
 * A skeleton holds the shape of what replaces it, so the bars step down in
 * width and the last one is short: a uniform block of grey reads as a missing
 * image rather than as a missing sentence. Decorative by design — the loading
 * status beside it is what assistive technology announces.
 */

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface SkeletonTextProps {
  /** How many lines of text are being replaced. */
  lines?: number;
  /** Height of one bar. Table rows and message lines use a taller one. */
  lineClassName?: string;
  className?: string;
}

/** Taken in order, repeating — the rhythm of real prose. */
const WIDTHS = ["100%", "92%", "60%"];

export function SkeletonText({ lines = 1, lineClassName, className }: SkeletonTextProps) {
  return (
    <div aria-hidden="true" className={cn("flex w-full flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={cn("h-3 rounded-sm", lineClassName)}
          style={{ width: WIDTHS[index % WIDTHS.length] ?? "100%" }}
        />
      ))}
    </div>
  );
}
