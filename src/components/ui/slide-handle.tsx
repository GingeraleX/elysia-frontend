"use client";

import React, { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";

/**
 * The handle that slides a panel in and out.
 *
 * One element in two orientations. The chat bar hangs it under its lower edge
 * and drags it up and down; the sidebar hangs it beside its right edge and
 * drags it sideways. The pill is the same in both — 64px of reach with a 3px
 * bar across the middle — so a reader who has learned one has learned the
 * other, and the two panels are said to be operated the same way.
 *
 * It is a button before it is a drag target. The drag is the accelerator; the
 * click is the promise, and it is what the keyboard and a screen reader get
 * (Enter and Space are the button's own).
 */

/** How thick the handle is — the panel it rides overlaps the content by this much. */
export const SLIDE_HANDLE_THICKNESS = "1.25rem";

/** How far the handle travels before a drag counts as a drag. */
const DRAG_DISTANCE = 18;

/** How fast it travels for the drag to count on its own. */
const DRAG_VELOCITY = 350;

/**
 * Which way a drag reads.
 *
 * The handle travels with the panel: dragging it the way the panel opens is
 * asking for it to open, dragging it the other way is asking for it to close.
 * That holds for both orientations, which is why the rule takes no direction —
 * the panel the handle rides already knows which way it opens.
 *
 * Null means the gesture did not travel far enough to mean anything, and the
 * panel stays as it is. Distance wins over speed: a deliberate slow drag is
 * clearer than a flick that happened to end the other way.
 */
export function slideIntent(offset: number, velocity: number): boolean | null {
  const byDistance = Math.abs(offset) > DRAG_DISTANCE;
  const bySpeed = Math.abs(velocity) > DRAG_VELOCITY;
  if (!byDistance && !bySpeed) return null;
  if (byDistance) return offset > 0;
  return velocity > 0;
}

export type SlideHandleOrientation = "vertical" | "horizontal";

export interface SlideHandleProps {
  /** What the handle controls, in the reader's language. */
  label: string;
  /** Whether the panel it rides is open. */
  open: boolean;
  /** Asked to open or to close the panel. */
  onOpenChange: (open: boolean) => void;
  /** Which way the panel travels. */
  orientation: SlideHandleOrientation;
  /** The element the handle controls, for assistive technology. */
  controls?: string;
  className?: string;
}

export const SlideHandle = React.forwardRef<HTMLButtonElement, SlideHandleProps>(
  ({ label, open, onOpenChange, orientation, controls, className }, ref) => {
    const reduceMotion = useReducedMotion();
    // A drag leaves a click behind when the pointer is released, which would
    // toggle the panel a second time and undo the gesture.
    const draggedRef = useRef(false);
    const vertical = orientation === "vertical";

    return (
      <motion.button
        ref={ref}
        type="button"
        drag={vertical ? "y" : "x"}
        dragSnapToOrigin
        dragMomentum={false}
        dragElastic={reduceMotion ? 0 : 0.18}
        onDragStart={() => {
          draggedRef.current = true;
        }}
        onDragEnd={(_, info) => {
          const offset = vertical ? info.offset.y : info.offset.x;
          const velocity = vertical ? info.velocity.y : info.velocity.x;
          const intent = slideIntent(offset, velocity);
          if (intent !== null) onOpenChange(intent);
          window.setTimeout(() => {
            draggedRef.current = false;
          }, 0);
        }}
        onClick={() => {
          if (draggedRef.current) return;
          onOpenChange(!open);
        }}
        aria-label={label}
        aria-expanded={open}
        aria-controls={controls}
        title={label}
        whileTap={{ scale: 0.94 }}
        className={cn(
          "pointer-events-auto flex shrink-0 items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
          vertical ? "h-5 w-16 rounded-b-lg" : "h-16 w-5 rounded-r-lg",
          className,
        )}
      >
        <span
          className={cn("rounded-full bg-secondary/50", vertical ? "h-[3px] w-7" : "h-7 w-[3px]")}
        />
      </motion.button>
    );
  },
);
SlideHandle.displayName = "SlideHandle";

export default SlideHandle;
