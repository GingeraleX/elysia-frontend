"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { ANSWER_CPS } from "./typed";

/**
 * Typewriter. Types while `run` is on, freezes while it is off: a reply that is
 * fading out must stay fully written instead of un-typing itself. Timing is
 * dt-based, so it runs identically at 60Hz, 144Hz or under load.
 */
export function useTyped(full: string, run: boolean, cps = ANSWER_CPS) {
  const [count, setCount] = useState(0);

  // A new string is a new take. Reset during render — React's documented
  // "adjust state when a prop changes" pattern — so no stale frame is painted.
  const [prev, setPrev] = useState(full);
  if (prev !== full) {
    setPrev(full);
    setCount(0);
  }

  const progress = useRef(0);
  useEffect(() => {
    progress.current = 0;
  }, [full]);

  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      progress.current += ((now - last) / 1000) * cps;
      last = now;
      const next = Math.min(Math.floor(progress.current), full.length);
      setCount((c) => (c === next ? c : next));
      if (next < full.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, full, cps]);

  return { text: full.slice(0, count), count, done: count >= full.length };
}

/**
 * A typed line that holds perfectly still while it is being written.
 *
 * A reply bubble is a shrink-to-fit box, so typing directly inside it grows the
 * box: right-aligned, the words already on screen slide left as new ones
 * arrive, and every extra line drags the rest of the page down with it. Both
 * read as "the text is jittering", and neither is fixable by slowing down.
 *
 * So the finished message is laid out first, invisibly, and the typed prefix is
 * stacked in the same grid cell on top of it. The box is its final width and
 * height from the first character, and the two copies wrap identically because
 * they are the same markup at the same weight. The caret gets a zero layout
 * footprint for the same reason — an 8px inline block can re-wrap a line the
 * moment it lands on it.
 */
export function TypedText({
  sizer,
  typed,
  done,
  className,
  caretClassName,
}: {
  /** the complete message, styled exactly as it will finally read */
  sizer: ReactNode;
  /** the prefix written so far */
  typed: ReactNode;
  done: boolean;
  className: string;
  caretClassName: string;
}) {
  return (
    <div className="grid">
      <p aria-hidden className={`invisible col-start-1 row-start-1 select-none ${className}`}>
        {sizer}
      </p>
      <p className={`col-start-1 row-start-1 ${className}`}>
        {typed}
        {!done && (
          <span
            aria-hidden
            className={`cursor-blink ml-[2px] inline-block h-[11px] w-[5px] align-middle ${caretClassName}`}
            style={{ marginRight: -7 }}
          />
        )}
      </p>
    </div>
  );
}
