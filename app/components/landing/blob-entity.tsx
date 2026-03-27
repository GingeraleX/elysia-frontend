"use client";

import { useEffect, useRef, useState } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";
import dynamic from "next/dynamic";
import {
  blobStoryForWidth,
  ENTITY_BOX_CSS,
  ENTITY_BOX_OFFSET_CSS,
  findScroller,
  fitEntity,
  lerp,
  spline,
  SPREAD,
  type BlobBeat,
  type EntityFit,
} from "./blob-story";

// Dynamically import the 3D sphere (same pattern as ChatPage)
const AbstractSphereScene = dynamic(() => import("@/app/components/threejs/abstract-sphere"), {
  ssr: false,
});

export function BlobEntity() {
  const { prefs } = useLocalization();
  const layerRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const stopsRef = useRef<{ key: string; beat: BlobBeat; stop: number }[]>([]);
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
        const boxPx = `${next.box}px`;
        const offsetPx = `${-next.box / 2}px`;
        el.style.width = boxPx;
        el.style.height = boxPx;
        el.style.marginLeft = offsetPx;
        el.style.marginTop = offsetPx;
      }
      // Also update React state for the dpr prop (less critical, can lag)
      setFit((prev) => {
        const changed = !(
          prev &&
          Math.abs(prev.box - next.box) < 2 &&
          Math.abs(prev.dpr - next.dpr) < 0.01
        );
        return changed ? next : prev;
      });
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
      const rects = new Map<string, { top: number; height: number }>();
      const story = blobStoryForWidth(window.innerWidth);
      const stops = story.reduce<{ key: string; beat: BlobBeat; stop: number }[]>(
        (acc, { key, at, beat }) => {
          let rect = rects.get(key);
          if (!rect) {
            const el = document.querySelector<HTMLElement>(`[data-blob-anchor="${key}"]`);
            if (!el) return acc;
            const r = el.getBoundingClientRect();
            rect = { top: r.top - frameTop + scrollPos, height: r.height };
            rects.set(key, rect);
          }
          // the scroll offset at which this fraction of the section is centred
          acc.push({ key, beat, stop: Math.max(0, rect.top + rect.height * at - vh / 2) });
          return acc;
        },
        [],
      );
      stops.sort((a, b) => a.stop - b.stop);

      /* Pacing. Section geometry alone bunches the beats: hero, marquee and
         manifesto together are shorter than one viewport, so the entire opening
         act of the story had to happen inside the first ~570px of scrolling on a
         ~4400px page — nearly half the scale swing and 70vw of travel before the
         reader had moved half a screen. That is what made the hero's size change
         read as a snap: it was the fastest part of the arc, in the one place it
         should be the stillest. So blend the geometric stops with an even
         distribution across the scrollable range. Order and section identity
         survive; every beat just gets a comparable amount of scroll to move
         through. 0 is the old clumping, 1 would ignore the anchors entirely. */
      const maxScroll = Math.max(1, docHeight - vh);
      const span = stops.length - 1 || 1;
      stops.forEach((entry, k) => {
        const geo = Math.min(maxScroll, Math.max(0, entry.stop));
        entry.stop = lerp(geo, (k / span) * maxScroll, SPREAD);
      });

      // Clamp boundaries: the first beat must land at scroll 0 (hero at the
      // top) and the last beat must land at maxScroll (CTA at the bottom).
      // The SPREAD blend can leave the last stop short of maxScroll when the
      // final section's geometric centre sits above the scroll limit — without
      // this clamp, scrolling to the bottom puts pos < lastStop, so the spline
      // interpolates between use-cases and CTA instead of returning the CTA
      // beat directly, and the blob converges to the wrong position/scale.
      if (stops.length > 0) {
        stops[0].stop = 0;
        stops[stops.length - 1].stop = maxScroll;
      }

      stopsRef.current = stops;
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
      const w = window.innerWidth;
      const story = blobStoryForWidth(w);
      const beatByKey = new Map(story.map((s) => [s.key, s.beat]));
      for (const stop of stops) {
        const next = beatByKey.get(stop.key);
        if (next) stop.beat = next;
      }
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
  const sampleStory = (pos: number): BlobBeat => {
    const stops = stopsRef.current;
    const last = stops.length - 1;
    if (last < 0) return blobStoryForWidth(window.innerWidth)[0].beat;
    if (pos <= stops[0].stop) return stops[0].beat;
    if (pos >= stops[last].stop) return stops[last].beat;

    let i = 0;
    while (i < last - 1 && pos > stops[i + 1].stop) i++;

    const knot = (j: number) => stops[Math.max(0, Math.min(last, j))];
    const [k0, k1, k2, k3] = [knot(i - 1), knot(i), knot(i + 1), knot(i + 2)];
    const along = (get: (b: BlobBeat) => number) =>
      spline(
        get(k0.beat),
        get(k1.beat),
        get(k2.beat),
        get(k3.beat),
        k0.stop,
        k1.stop,
        k2.stop,
        k3.stop,
        pos,
      );

    const rawX = along((b) => b.x);
    const rawY = along((b) => b.y);
    const xMin = Math.min(k1.beat.x, k2.beat.x);
    const xMax = Math.max(k1.beat.x, k2.beat.x);
    const yMin = Math.min(k1.beat.y, k2.beat.y);
    const yMax = Math.max(k1.beat.y, k2.beat.y);

    return {
      x: Math.min(xMax, Math.max(xMin, rawX)),
      y: Math.min(yMax, Math.max(yMin, rawY)),
      scale: along((b) => b.scale),
      opacity: Math.min(
        1,
        Math.max(
          0,
          along((b) => b.opacity),
        ),
      ),
      immerse: Math.min(
        1,
        Math.max(
          0,
          along((b) => b.immerse),
        ),
      ),
    };
  };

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
    const LERP_FACTOR = 0.12;
    /** below this delta a value is "there" — snap it, skip the DOM write */
    const EPSILON = 0.001;

    const tick = () => {
      const pos = scrollerRef.current?.scrollTop ?? window.scrollY;
      const target = sampleStory(pos);
      const cur = curRef.current;

      // Lerp each channel toward its target. When the gap is below EPSILON
      // snap to the exact value — kills denormalized floats that waste DOM
      // parsing for numbers the eye cannot see. `moved` tracks whether any
      // channel actually changed, so the DOM write below can be skipped.
      let moved = false;

      const dx = target.x - cur.x;
      if (Math.abs(dx) < EPSILON) {
        cur.x = target.x;
      } else {
        cur.x += dx * LERP_FACTOR;
        moved = true;
      }

      const dy = target.y - cur.y;
      if (Math.abs(dy) < EPSILON) {
        cur.y = target.y;
      } else {
        cur.y += dy * LERP_FACTOR;
        moved = true;
      }

      const ds = target.scale - cur.scale;
      if (Math.abs(ds) < EPSILON) {
        cur.scale = target.scale;
      } else {
        cur.scale += ds * LERP_FACTOR;
        moved = true;
      }

      const dop = target.opacity - cur.opacity;
      if (Math.abs(dop) < EPSILON) {
        cur.opacity = target.opacity;
      } else {
        cur.opacity += dop * LERP_FACTOR;
        moved = true;
      }

      const di = target.immerse - cur.immerse;
      if (Math.abs(di) < EPSILON) {
        cur.immerse = target.immerse;
      } else {
        cur.immerse += di * LERP_FACTOR;
        moved = true;
      }

      // Only touch the DOM when something actually moved — style writes
      // invalidate layout, so skipping idle frames saves real battery.
      if (moved) {
        const el = layerRef.current;
        if (el) {
          el.style.transform = `translate3d(${cur.x}vw, ${cur.y}vh, 0) scale(${cur.scale})`;
          el.style.opacity = String(cur.opacity);
        }

        const veil = veilRef.current;
        if (veil) veil.style.opacity = String(cur.immerse * 0.55);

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
