"use client";

import React, { useRef } from "react";
import {
  animate,
  motion,
  useReducedMotion,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";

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
 *
 * The drag is the panel's own movement, not the handle's. The handle rides the
 * panel's edge, so while the pointer travels the panel travels with it: the
 * reader sees what is inside the drawer before deciding to open it, instead of
 * opening and closing to find out. A drag that reaches halfway commits the
 * panel, so the gesture ends on its own rather than asking for an endless
 * pull.
 */

/** How thick the handle is — the panel it rides overlaps the content by this much. */
export const SLIDE_HANDLE_THICKNESS = "1.25rem";

/**
 * The share of the travel at which a released drag commits the panel.
 *
 * Halfway: by then the reader has seen the drawer come out and committed to a
 * direction, which is the point at which the movement stops being a peek and
 * becomes an answer.
 */
export const SLIDE_COMMIT_FRACTION = 0.5;

/** How fast it travels for a flick to count on its own. */
export const SLIDE_FLICK_VELOCITY = 350;

/**
 * The spring a drawer settles with.
 *
 * The panel is a drawer: it has weight, it is pushed and released, and it
 * comes to rest rather than stopping dead. Fast enough not to be sluggish,
 * soft enough not to bounce. Shared by the two panels this handle controls,
 * so the sidebar and the chat bar come to rest the same way.
 */
export const SLIDE_DRAWER_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 40,
  mass: 0.9,
} as const;

/**
 * Brings a drawer's reveal to rest, open or closed.
 *
 * The spring rather than a snap is what makes a released drag feel like the
 * drawer has weight instead of having been teleported. Shared by the two panels
 * this handle controls, so the sidebar and the chat bar come to rest the same
 * way.
 *
 * The returned animation can be stopped: a panel told to change its mind
 * mid-flight must not keep travelling to where it was going.
 */
export function settleDrawer(
  reveal: MotionValue<number>,
  open: boolean,
  reduceMotion: boolean | null,
): AnimationPlaybackControls | null {
  if (reduceMotion) {
    reveal.set(open ? 1 : 0);
    return null;
  }
  return animate(reveal, open ? 1 : 0, SLIDE_DRAWER_SPRING);
}

/** How far the handle has to move before the gesture stops being a click. */
const DRAG_THRESHOLD = 4;

/** How long a flick remembers the movement it was made of. */
const VELOCITY_WINDOW = 80;

/**
 * Where the panel sits while it is being dragged.
 *
 * Zero is closed, one is open, and the numbers between are the panel on its
 * way. The offset is the distance the pointer has travelled, in the direction
 * the panel opens.
 */
export function slideProgress(open: boolean, offset: number, travel: number): number {
  if (travel <= 0) return open ? 1 : 0;
  return (open ? 1 : 0) + offset / travel;
}

/**
 * The panel's position while it is being dragged.
 *
 * The panel tracks the pointer exactly, so the handle under the reader's
 * finger and the panel it rides never disagree.
 *
 * It never goes past either end. A drawer has one home, and a pull that
 * reaches it stops there: the panel does not slide out of its slot, the
 * layout does not grow wider than the panel it is holding, and the handle
 * does not leave the edge it rides. Past the end the panel simply stops
 * following the pointer, which is what a drawer at its end feels like.
 */
export function slideReveal(open: boolean, offset: number, travel: number): number {
  const progress = slideProgress(open, offset, travel);
  if (progress > 1) return 1;
  if (progress < 0) return 0;
  return progress;
}

/**
 * The state a released drag commits the panel to, or null for "no change".
 *
 * Distance wins over speed: a deliberate slow drag is clearer than a flick
 * that happened to end the other way. A flick is the exception — it travels
 * too little to be a drag and still means something.
 */
export function slideCommit(
  open: boolean,
  offset: number,
  velocity: number,
  travel: number,
): boolean | null {
  const progress = slideProgress(open, offset, travel);
  const threshold = open ? 1 - SLIDE_COMMIT_FRACTION : SLIDE_COMMIT_FRACTION;
  const crossed = open ? progress <= threshold : progress >= threshold;
  if (crossed) return !open;

  const flicking = Math.abs(velocity) > SLIDE_FLICK_VELOCITY;
  const towardsOpen = velocity > 0;
  if (flicking && towardsOpen !== open) return !open;

  return null;
}

/** One sample of the pointer's path: where it was and when. */
interface PointerSample {
  at: number;
  point: number;
}

/** The drag in flight. */
interface SlideDrag {
  pointerId: number;
  start: number;
  offset: number;
  samples: PointerSample[];
}

/**
 * How fast the pointer was travelling when the drag ended.
 *
 * Measured over the last moments of the gesture rather than between the last
 * two events: a single frame can be a pause, and a pause is not a flick.
 */
function dragVelocity(samples: PointerSample[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1]!;
  let first = samples[0]!;
  for (const sample of samples) {
    if (last.at - sample.at > VELOCITY_WINDOW) break;
    first = sample;
  }
  const elapsed = (last.at - first.at) / 1000;
  if (elapsed <= 0) return 0;
  return (last.point - first.point) / elapsed;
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
  /**
   * How far the panel travels to open, in px.
   *
   * Read when the drag starts rather than held as a number, so the gesture
   * follows the theme: a panel that is wider today takes a longer pull.
   */
  travel: () => number;
  /** The panel's position while the pointer drags the handle: 0 closed, 1 open. */
  onReveal?: (reveal: number) => void;
  /** The drag ended and the panel settles to this state. */
  onSettle?: (open: boolean) => void;
  /** The element the handle controls, for assistive technology. */
  controls?: string;
  className?: string;
}

export const SlideHandle = React.forwardRef<HTMLButtonElement, SlideHandleProps>(
  (
    { label, open, onOpenChange, orientation, travel, onReveal, onSettle, controls, className },
    ref,
  ) => {
    const reduceMotion = useReducedMotion();
    // A drag leaves a click behind when the pointer is released, which would
    // toggle the panel a second time and undo the gesture.
    const draggedRef = useRef(false);
    const dragRef = useRef<SlideDrag | null>(null);
    const vertical = orientation === "vertical";

    const pointOf = (event: React.PointerEvent<HTMLButtonElement>): number =>
      vertical ? event.clientY : event.clientX;

    const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const point = pointOf(event);
      dragRef.current = {
        pointerId: event.pointerId,
        start: point,
        offset: 0,
        samples: [{ at: event.timeStamp, point }],
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const point = pointOf(event);
      drag.offset = point - drag.start;
      drag.samples.push({ at: event.timeStamp, point });
      if (!draggedRef.current && Math.abs(drag.offset) > DRAG_THRESHOLD) {
        draggedRef.current = true;
      }
      onReveal?.(slideReveal(open, drag.offset, travel()));
    };

    const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (!draggedRef.current) return;

      const velocity = dragVelocity(drag.samples);
      const commit = reduceMotion ? null : slideCommit(open, drag.offset, velocity, travel());
      if (commit !== null) onOpenChange(commit);
      onSettle?.(commit ?? open);

      // The click the browser sends after the release must not toggle the
      // panel a second time.
      window.setTimeout(() => {
        draggedRef.current = false;
      }, 0);
    };

    return (
      <motion.button
        ref={ref}
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          if (draggedRef.current) return;
          onOpenChange(!open);
        }}
        aria-label={label}
        aria-expanded={open}
        aria-controls={controls}
        title={label}
        // The one stable name this element has: its label is copy and is
        // translated, but a browser test still has to be able to find the
        // handle it is going to drag.
        data-slide-handle={orientation}
        whileTap={{ scale: 0.94 }}
        className={cn(
          "pointer-events-auto flex shrink-0 touch-none items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
          // The handle is a tab on the panel's edge, not a hairline drawn on
          // it. A hairline on a border is invisible, and a handle the reader
          // cannot see is a handle that is not there. The flat, unbordered
          // edge is the one that meets the panel — the top edge for the bar
          // it hangs from, the left edge for the panel it rides beside — so
          // the tab reads as part of the panel rather than laid over it.
          vertical
            ? "h-5 w-16 rounded-b-lg border border-t-0 border-border/70 bg-background/90 shadow-sm"
            : "h-16 w-5 rounded-r-lg border border-l-0 border-border/70 bg-background/90 shadow-sm",
          className,
        )}
      >
        <span
          className={cn("rounded-full bg-secondary", vertical ? "h-[3px] w-7" : "h-7 w-[3px]")}
        />
      </motion.button>
    );
  },
);
SlideHandle.displayName = "SlideHandle";

export default SlideHandle;
