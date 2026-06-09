"use client";

import { useEffect, useRef, useState } from "react";
import { useLocalization } from "@/contexts/localization-context";
import { at } from "@/lib/narrow";
import dynamic from "next/dynamic";
import {
  blobStoryForWidth,
  ENTITY_BOX_CSS,
  ENTITY_BOX_OFFSET_CSS,
  findScroller,
  fitEntity,
} from "./blob-story";
import type { BlobBeat, EntityFit } from "./blob-story";
import { fitChanged, stageStyle } from "./blob-fit";
import { DRIVE_EPSILON, DRIVE_LERP_FACTOR, advanceBeat } from "./blob-lerp";
import { sampleStops } from "./blob-sample";
import { beatTransform, veilOpacity } from "./blob-stage";
import { buildBlobStops, retargetStops, type AnchorRect, type StoryStop } from "./blob-stops";

// Dynamically import the 3D sphere (same pattern as ChatPage)
const AbstractSphereScene = dynamic(() => import("@/features/threejs/abstract-sphere"), {
  ssr: false,
});

export function BlobEntity() {
  const { prefs } = useLocalization();
  const layerRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const stopsRef = useRef<StoryStop[]>([]);
  const scrollerRef = useRef<HTMLElement | null>(null);
  /** inertial lerp accumulator — current (smoothed) beat values */
  const curRef = useRef<BlobBeat>({ x: 0, y: 0, scale: 1, opacity: 0.7, immerse: 0 });
  /** shared wake handle — the drive effect writes it, measure() calls it
      after updating stops so the tick loop re-animates to the new targets
      instead of sitting at the old converged position after a resize. */
  const wakeRef = useRef<(() => void) | null>(null);
  /** the fitted box in px — null until the viewport has been measured once, so
      the first paint (and the server render) uses the CSS fallback */
  const [fit, setFit] = useState<EntityFit | null>(null);

  /* ── Fit the entity to the viewport, and keep it fitted.
        The box is written in px, so a resize re-renders the blob at its new
        size instead of stretching a bitmap, and r3f's own ResizeObserver picks
        the change up from the element. The story re-measures off the same event
        (below), so the entity and its choreography change size together.

        PERF: the box dimensions are written DIRECTLY to the DOM via layerRef,
        bypassing React's batched state updates. The blob's transform uses
        vw/vh units which the browser recalculates instantly on resize — if the
        box size went through setState → re-render → commit, there would be a
        frame where the transform moved the blob but the box was still the old
        size, causing a visible crop. Direct DOM writes keep the box and the
        transform in the same paint. React state is still updated for the dpr
        prop (which AbstractSphereScene needs), but the box itself is immediate.
        rAF-coalesced so a drag-resize doesn't stack layout reads. ── */
  useEffect(() => {
    let raf = 0;
    const apply = () => {
      raf = 0;
      const next = fitEntity();
      const el = layerRef.current;
      // Write box dimensions directly to the DOM for synchronous update
      if (el) {
        const style = stageStyle(next);
        el.style.width = style.width;
        el.style.height = style.height;
        el.style.marginLeft = style.marginLeft;
        el.style.marginTop = style.marginTop;
      }
      // Also update React state for the dpr prop (less critical, can lag)
      setFit((prev) => (fitChanged(prev, next) ? next : prev));
    };
    const onResize = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  /* ── Measure where each anchor lands, in scroll px of the real scroller.
        Re-runs on language change: translated copy has different lengths,
        so section heights — and therefore the beat stops — all shift.
        Also re-runs on resize (debounced 120ms): the section scroll positions,
        viewport height, and responsive beat values all change with the
        viewport. The debounce gives the fit effect time to commit the new
        canvas box size before we read getBoundingClientRect(), so the rects
        are never stale. ── */
  useEffect(() => {
    const measure = () => {
      // Resolve once and then hold it. Re-walking on every measurement lets a
      // box that only pretends to scroll take over mid-session, and its
      // scrollTop is a permanent zero — the story would jump to its opening
      // beat without the scroll position moving at all.
      if (!scrollerRef.current?.isConnected) scrollerRef.current = findScroller();
      const s = scrollerRef.current;
      const vh = s ? s.clientHeight : window.innerHeight;
      const docHeight = s ? s.scrollHeight : document.body.scrollHeight;
      const scrollPos = s ? s.scrollTop : window.scrollY;

      // Measure section positions WITHOUT scrolling. getBoundingClientRect()
      // returns viewport-relative rects; adding scrollPos converts them to
      // document-relative positions within the scroller's content. This avoids
      // the scroll-to-top-and-back that was firing scroll events and causing
      // a visible frame disruption on every resize when scrolled down.
      const frameTop = s ? s.getBoundingClientRect().top : 0;
      const rects = new Map<string, AnchorRect>();
      const story = blobStoryForWidth(window.innerWidth);
      for (const { key } of story) {
        const el = document.querySelector<HTMLElement>(`[data-blob-anchor="${key}"]`);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        rects.set(key, { top: r.top - frameTop + scrollPos, height: r.height });
      }

      /* The stops themselves — geometric centres, the SPREAD blend toward an
         even distribution, and the two clamps that keep the ends reachable —
         are in blob-stops.ts, where they are testable as numbers. */
      stopsRef.current = buildBlobStops({
        anchors: rects,
        story,
        viewportHeight: vh,
        docHeight,
      });
      wakeRef.current?.();
    };

    measure();

    /* The document can change height without the window changing size — a lazy
       section mounting, a webfont swapping, translated copy landing late. The
       stops are measured off section boxes, so a height change nobody
       re-measures leaves the entity choreographing against a page that no
       longer exists. Observed on the CONTENT, not on the scroller: the scroller
       is a fixed-height viewport whose own box never moves. Gated on a real
       change (48px or 1.5% of the document, whichever is larger) so the
       observer can never feed itself — measure() writes no layout. */
    let lastHeight = 0;
    const ro = new ResizeObserver(() => {
      const s = scrollerRef.current;
      const h = s ? s.scrollHeight : document.body.scrollHeight;
      if (Math.abs(h - lastHeight) < Math.max(48, h * 0.015)) return;
      lastHeight = h;
      measure();
    });
    ro.observe((scrollerRef.current?.firstElementChild as HTMLElement | null) ?? document.body);

    const raf = requestAnimationFrame(measure);
    const timers = [600, 1600].map((ms) => window.setTimeout(measure, ms));

    // Resize: two-phase update.
    // 1) IMMEDIATE — resolve which tier the new width falls into and swap
    //    the beat values. Pure computation, no DOM reads, so it's safe to
    //    run on every resize event. The blob starts animating to the new
    //    tier's positions right away.
    // 2) DEBOUNCED (120ms) — full measure() re-reads section positions via
    //    getBoundingClientRect(). The delay gives the fit effect time to
    //    commit the new canvas box size so the rects are never stale.
    const applyBeats = () => {
      const stops = stopsRef.current;
      if (!stops.length) return;
      retargetStops(stops, blobStoryForWidth(window.innerWidth));
      wakeRef.current?.();
    };

    let resizeTimer = 0;
    const onResize = () => {
      applyBeats();
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(measure, 120);
    };
    window.addEventListener("resize", onResize);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, [prefs.language]);

  /* ── Sample the story at a scroll offset of the real scroller ─ */
  const sampleStory = (pos: number): BlobBeat =>
    sampleStops(
      stopsRef.current,
      pos,
      at(blobStoryForWidth(window.innerWidth), 0, "opening beat").beat,
    );

  /* ── Drive it. Reads scroll inside the frame loop: zero React re-renders.
        Delayed start: the tick loop waits 1600ms for the layout to settle
        (fonts, WebGL canvas) before animating. Without this, the blob animates
        to wrong positions computed from the pre-settlement measure, then snaps
        when the re-measure timers fix the stops.
        Inertial lerp: smooths the spline output with a small lag factor (~60ms
        settle time) so the blob decelerates gently instead of stopping abruptly.
        The factor is small enough that it doesn't cause the 160ms snap from before.

        PERF: the loop is NOT permanent. Each tick checks whether every value
        has converged (delta < EPSILON). When they have, values are snapped to
        the exact target — no denormalized floats like 5.6e-147 — and the rAF
        chain stops. A passive scroll listener wakes it again. DOM writes are
        gated on `moved`, so idle frames touch nothing. On mobile this is the
        difference between a constant 60fps drain and zero CPU between scrolls. ── */
  useEffect(() => {
    let raf = 0;
    let started = false;
    let running = false;
    const tick = () => {
      const pos = scrollerRef.current?.scrollTop ?? window.scrollY;
      // One inertial step toward the sampled target — the snap-to-target and
      // the `moved` flag that ends the loop live in blob-lerp.ts.
      const { beat, moved } = advanceBeat(
        curRef.current,
        sampleStory(pos),
        DRIVE_LERP_FACTOR,
        DRIVE_EPSILON,
      );
      curRef.current = beat;

      // Only touch the DOM when something actually moved — style writes
      // invalidate layout, so skipping idle frames saves real battery.
      if (moved) {
        const el = layerRef.current;
        if (el) {
          el.style.transform = beatTransform(beat);
          el.style.opacity = String(beat.opacity);
        }

        const veil = veilRef.current;
        if (veil) veil.style.opacity = String(veilOpacity(beat));

        raf = requestAnimationFrame(tick);
      } else {
        // Converged — stop the loop. The scroll listener wakes it.
        running = false;
      }
    };

    const wake = () => {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    };

    // Publish wake so measure() can restart the loop after updating stops
    // (e.g. on resize, when responsive beats change the target positions).
    wakeRef.current = wake;

    // Wait for layout to settle before starting the animation loop
    const startTimer = window.setTimeout(() => {
      started = true;
      // Attach the scroller listener once the scroller is known
      const scroller = scrollerRef.current;
      if (scroller) {
        scroller.addEventListener("scroll", wake, { passive: true });
      }
      wake();
    }, 1600);

    // Window scroll as a fallback (findScroller may resolve to body)
    window.addEventListener("scroll", wake, { passive: true });

    return () => {
      wakeRef.current = null;
      window.clearTimeout(startTimer);
      if (started) cancelAnimationFrame(raf);
      const scroller = scrollerRef.current;
      if (scroller) scroller.removeEventListener("scroll", wake);
      window.removeEventListener("scroll", wake);
    };
  }, []);

  /* The fitted box, or the CSS fallback for the first paint. They are the same
     number, so swapping one for the other is invisible. */
  const box = fit ? `${fit.box}px` : ENTITY_BOX_CSS;
  const boxOffset = fit ? `${-fit.box / 2}px` : ENTITY_BOX_OFFSET_CSS;

  return (
    <>
      {/* The entity — one single blob, positioned entirely by the story.
          Depth is STATIC: z-20 for the whole page life, never rewritten at
          runtime. Content picks its side with .blob-behind (z-10) and
          .blob-front (z-30) — see globals.css and the wrapper comment above.
          pointer-events is NONE both via the Tailwind class and the inline
          style — the Canvas inside sets up its own event listeners, and the
          inline style guarantees nothing can intercept scroll/wheel events
          even though the stage floats above parts of the content. Deliberately
          NO edge mask. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[20]"
        style={{ pointerEvents: "none" }}
      >
        <div className="absolute h-0 w-0" style={{ left: "50%", top: "50%" }}>
          <div
            ref={layerRef}
            data-blob-layer
            className="absolute left-0 top-0 will-change-transform"
            style={{
              width: box,
              height: box,
              marginLeft: boxOffset,
              marginTop: boxOffset,
            }}
          >
            {/* dpr comes from the fit: 1 up to ENTITY_BUDGET device px of box,
                then under 1 so a huge window still gets a huge blob at the same
                fill cost. The strength refs are left null on purpose: wired up,
                the shader chased them with a fixed per-frame lerp and kept
                rippling the surface for about half a second after scrolling
                stopped. uTime animates it regardless — it is never static. */}
            <AbstractSphereScene
              debug={false}
              displacementStrength={null}
              distortionStrength={null}
              dpr={fit?.dpr ?? 1}
              fov={56}
            />
          </div>
        </div>
      </div>

      {/* Its atmosphere — the "you are inside it" veil. Not a second blob:
          a screen-blend wash whose opacity is the current immerse value.
          z-60 keeps it above everything, including platform/CTA (z-50) and
          the nav (z-55). */}
      <div
        ref={veilRef}
        data-blob-veil
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60] opacity-0 mix-blend-screen"
        style={{
          pointerEvents: "none",
          background:
            "radial-gradient(115% 95% at 50% 50%, hsl(var(--accent) / 0.30), hsl(var(--highlight) / 0.14) 46%, transparent 74%)",
        }}
      />
    </>
  );
}
