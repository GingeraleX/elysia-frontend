"use client";

/**
 * DisplaySkeleton — the placeholder shown while a display payload is streamed.
 *
 * The model writes the payload as a fenced JSON block at the end of its answer.
 * Until the closing fence arrives the block cannot be parsed, so instead of the
 * half-written JSON (one long line that overflows the conversation) the reader
 * sees a placeholder shaped like the display that is coming: cards for a
 * catalogue, rows for a table, a plot for a chart. When the block completes it
 * is swapped for the real component. The shape is chosen from the payload type
 * the parser could already read, falling back to a neutral card when the type
 * has not arrived yet.
 */

import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/loading/skeleton-text";
import type { DisplayType } from "./display-blocks";

interface DisplaySkeletonProps {
  type: DisplayType | null;
}

/** A catalogue card: image, name, brand, price. Three across, like the real row. */
function ProductShape() {
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-xl border border-secondary/10 bg-background_alt"
        >
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="flex flex-col gap-2 p-3">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-1 h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A table: a header row and a handful of body rows. */
function TableShape() {
  return (
    <div className="w-full overflow-hidden rounded-lg border border-secondary/10 bg-background_alt">
      <div className="grid grid-cols-4 gap-3 border-b border-secondary/10 p-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="grid grid-cols-4 gap-3 p-3">
          {[0, 1, 2, 3].map((col) => (
            <Skeleton key={col} className="h-3 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A document card: title, byline, body. */
function DocumentShape() {
  return (
    <div className="flex w-full flex-col gap-3">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-lg border border-secondary/10 bg-background_alt p-4"
        >
          <Skeleton className="h-4 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-20" />
          </div>
          <SkeletonText lines={3} />
        </div>
      ))}
    </div>
  );
}

/** A ticket card: title, status chip, body, footer meta. */
function TicketShape() {
  return (
    <div className="flex w-full flex-col gap-3">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-md bg-background_alt p-3">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <SkeletonText lines={2} />
          <div className="flex gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A thread: participants, then a few alternating message bubbles. */
function ThreadShape() {
  return (
    <div className="flex w-full flex-col gap-3 rounded-lg bg-background_alt p-3">
      <Skeleton className="h-3 w-32" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`flex max-w-[80%] flex-col gap-2 rounded-lg bg-secondary/5 p-2 ${
            i % 2 === 1 ? "self-end" : "self-start"
          }`}
        >
          <Skeleton className="h-3 w-16" />
          <SkeletonText lines={2} />
        </div>
      ))}
    </div>
  );
}

/** A single message: avatar, author, body. */
function MessageShape() {
  return (
    <div className="flex w-full flex-col gap-2 rounded-lg bg-background_alt p-3">
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-6 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>
      <SkeletonText lines={3} />
    </div>
  );
}

/** Aggregation stat tiles: a big number over a label. */
function AggregationShape() {
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-lg border border-secondary/10 bg-background_alt p-3"
        >
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

const BAR_HEIGHTS = [45, 70, 35, 85, 55, 65, 40];

/** A chart: title, a framed plot, an axis. Bars or a line, by variant. */
function ChartShape({ variant }: { variant: "bars" | "line" }) {
  return (
    <div className="flex w-full flex-col gap-3 rounded-lg border border-secondary/10 bg-background p-4">
      <Skeleton className="h-3 w-40" />
      <div className="h-40 w-full">
        {variant === "bars" ? (
          <div className="flex h-full w-full items-end gap-2">
            {BAR_HEIGHTS.map((height, i) => (
              <Skeleton key={i} className="flex-1 rounded-t-md" style={{ height: `${height}%` }} />
            ))}
          </div>
        ) : (
          <div className="h-full w-full animate-pulse rounded-md border border-secondary/10 bg-secondary/5">
            <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full">
              <polyline
                points="0,32 20,24 40,28 60,12 80,18 100,6"
                fill="none"
                stroke="hsl(var(--primary) / 0.3)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        )}
      </div>
      <Skeleton className="h-2 w-full" />
    </div>
  );
}

/** The neutral placeholder when the type has not been read yet. */
function GenericShape() {
  return (
    <div className="flex w-full flex-col gap-3 rounded-lg border border-secondary/10 bg-background_alt p-4">
      <Skeleton className="h-4 w-1/3" />
      <SkeletonText lines={3} />
      <div className="flex gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-12 rounded-full" />
      </div>
    </div>
  );
}

function shapeFor(type: DisplayType | null) {
  switch (type) {
    case "product":
    case "ecommerce":
      return <ProductShape />;
    case "table":
    case "mapped":
    case "generic":
      return <TableShape />;
    case "document":
      return <DocumentShape />;
    case "ticket":
      return <TicketShape />;
    case "conversation":
      return <ThreadShape />;
    case "message":
      return <MessageShape />;
    case "aggregation":
      return <AggregationShape />;
    case "bar_chart":
    case "histogram_chart":
      return <ChartShape variant="bars" />;
    case "scatter_or_line_chart":
      return <ChartShape variant="line" />;
    default:
      return <GenericShape />;
  }
}

const DisplaySkeleton: React.FC<DisplaySkeletonProps> = ({ type }) => {
  // Purely decorative: the localized "what is happening" text belongs to the
  // status row below the answer (ChatStatusRow), not above the placeholder.
  return (
    <div aria-hidden="true" className="chat-animation w-full max-w-full min-w-0">
      {shapeFor(type)}
    </div>
  );
};

export default DisplaySkeleton;
