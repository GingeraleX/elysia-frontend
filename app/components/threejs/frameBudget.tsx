"use client";

import { useEffect, useState, type RefObject } from "react";
import { useThree } from "@react-three/fiber";

export type FrameLoopMode = "always" | "demand" | "never";

/** At or above this rate the loop stays bound to the display refresh. */
const VSYNC_FPS = 60;

/**
 * Which r3f frameloop a blob canvas should run.
 *
 * "never" is the pause: while the canvas is scrolled out of view, or the tab is
 * hidden, nothing renders at all. The blob animates from `uTime`, so an
 * unpaused instance behind another page keeps paying its full frame time — and
 * that frame time is measured in tens of milliseconds.
 *
 * "demand" is the frame cap: the scene renders only when invalidated, which
 * FrameTicker does on a timer. "always" is the default because the display
 * refresh is the real ceiling — on a 144 Hz panel that is 144 renders a second,
 * not 60 — so anything that lowers the rate has to be asked for explicitly.
 */
export function useFrameLoop(
  hostRef: RefObject<HTMLElement | null>,
  pauseWhenHidden: boolean,
  maxFps: number
): FrameLoopMode {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!pauseWhenHidden) {
      setPaused(false);
      return;
    }

    const host = hostRef.current;
    let onScreen = true;
    let hidden = typeof document !== "undefined" && document.hidden;
    const apply = () => setPaused(!onScreen || hidden);

    let observer: IntersectionObserver | null = null;
    if (host && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          onScreen = entries[0]?.isIntersecting ?? true;
          apply();
        },
        { threshold: 0 }
      );
      observer.observe(host);
    }

    const onVisibilityChange = () => {
      hidden = document.hidden;
      apply();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    apply();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hostRef, pauseWhenHidden]);

  if (paused) return "never";
  return maxFps > 0 && maxFps < VSYNC_FPS ? "demand" : "always";
}

/**
 * Drives the frame cap. Must live inside the Canvas: `invalidate` is the render
 * loop's own wake-up call.
 *
 * It needs no coordination with the pause — r3f ignores `invalidate()` while
 * the loop is in "never" mode, so the timer below is inert until the canvas
 * comes back into view.
 */
export function FrameTicker({ maxFps }: { maxFps: number }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!(maxFps > 0 && maxFps < VSYNC_FPS)) return;
    const id = window.setInterval(
      () => invalidate(),
      Math.round(1000 / maxFps)
    );
    return () => window.clearInterval(id);
  }, [invalidate, maxFps]);

  return null;
}
