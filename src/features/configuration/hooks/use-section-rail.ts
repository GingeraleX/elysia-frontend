"use client";

import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { sectionElementId, type ConfigSectionId } from "../sections-meta";
import { activeSectionIndex, JUMP_HEADROOM_PX } from "../utils/section-rail";

/**
 * useSectionRail — the scroll position of the panel stack, as one current id.
 *
 * The container arrives as a callback ref rather than a ref object: the stack
 * mounts only once a configuration has loaded, and an effect keyed on a ref
 * object would never learn that it had appeared.
 *
 * Measurement is coalesced into one animation frame, so a scroll that fires
 * sixty events measures sixty times at most once per frame, and the rail keeps
 * up with a drag on the scrollbar without laying out on every event.
 */
export function useSectionRail(ids: readonly [ConfigSectionId, ...ConfigSectionId[]]) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<ConfigSectionId>(ids[0]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!container) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const edge = container.getBoundingClientRect().top;
      const tops = ids.map((id) => {
        const panel = document.getElementById(sectionElementId(id));
        return panel
          ? panel.getBoundingClientRect().top - edge + container.scrollTop
          : Number.POSITIVE_INFINITY;
      });
      const index = activeSectionIndex(
        tops,
        container.scrollTop,
        container.scrollHeight - container.clientHeight - container.scrollTop,
      );
      const next = ids[index];
      if (next) setActiveId(next);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    container.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      container.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [container, ids]);

  const jumpTo = useCallback(
    (id: ConfigSectionId) => {
      const panel = container ? document.getElementById(sectionElementId(id)) : null;
      if (!container || !panel) return;
      const top =
        panel.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop;
      container.scrollTo({
        top: Math.max(0, top - JUMP_HEADROOM_PX),
        behavior: reduceMotion ? "auto" : "smooth",
      });
      setActiveId(id);
    },
    [container, reduceMotion],
  );

  return { setScrollContainer: setContainer, activeId, jumpTo };
}
