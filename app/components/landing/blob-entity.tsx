"use client";

import { useEffect, useRef, useState } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";
import dynamic from "next/dynamic";

// Dynamically import the 3D sphere (same pattern as ChatPage)
const AbstractSphereScene = dynamic(() => import("@/app/components/threejs/abstract-sphere"), {
  ssr: false,
});

/* ────────────────────────────────────────────────────────────
   THE ENTITY — one 3D blob, travelling a scroll-driven story arc.

   Five sections declare a "beat" each: where the entity sits, how big it
   is, and how much it envelops the foreground when that section is
   centred in the viewport. The beats are waypoints, and a Catmull–Rom
   spline threads one continuous curve through them — the blob follows
   the spline directly, glued to the scroll position with no lag.
   Size and position only: it never deforms, and it never outgrows its box.
   Its DEPTH never changes either: the stage sits at ONE static z-index
   (z-20) for the whole page life and nothing rewrites it at runtime — the
   front/back feel comes from content opting into a side of it with the
   .blob-behind / .blob-front classes (globals.css). The use-case rows sit
   under the entity while their heading block stands over it; the manifesto
   statement sits under it. Depth is authored per block, so no beat — and no
   scroll position — can re-stack the page mid-read.
   ──────────────────────────────────────────────────────────── */

export type BlobBeat = {
  /** vw offset from viewport centre */
  x: number;
  /** vh offset from viewport centre */
  y: number;
  /** uniform scale — the only size channel, and the only thing besides
      position a beat is allowed to touch. Scaling one axis alone deforms the
      sphere, and so does rotateY under a perspective: both turn a body into a
      shape. Rotation isn't missed either — AbstractSphere orbits its own
      camera, so the light already travels across it. */
  scale: number;
  opacity: number;
  /** 0..1 — how much it envelops the foreground. Drives the veil opacity. */
  immerse: number;
};

/**
 * One anchor = one place the entity lives during one section. `at` is the
 * fraction of that section's height ("0" when it enters the viewport, "1" when
 * it leaves), so a long section gets its own little choreography and the entity
 * keeps travelling while you read instead of freezing between two centres.
 *
 * The beats are waypoints on ONE curve, not N poses: read the x column
 * as a wave that swings right→left→right→left with a long period, and the
 * scale column as a slower swell riding on top of it.
 *
 * 01 HERO      — large, off to the right, the opening statement
 * 02 MANIFESTO — high immerse, the reader enters the entity
 * 03 PLATFORM  — full-screen, feel like we're inside it (scale 1.10, immerse 0.92)
 * 04 USE-CASES — way smaller, gliding between the rows (.blob-behind) and the heading block (.blob-front)
 * 05 CTA       — huge at the bottom center
 *
 * `scale` is a fraction of the canvas box, which is sized to the largest the
 * entity ever appears. It must stay ≤ 1.15: past that the render would be
 * magnified by the compositor instead of drawn, and the blob would start
 * clipping on its own rectangle. See fitEntity().
 *
 * Values alone don't set the pace — the scroll distance between two beats does,
 * so the deltas below are written against SPREAD's even distribution (see
 * measure()): each beat gets a comparable amount of scroll to move through.
 */
export type BlobAnchor = { key: string; at: number; beat: BlobBeat };

/**
 * Responsive beat story — the blob choreography adapts to the viewport.
 *
 * x is in vw and y in vh, so the same number moves the blob very different
 * distances on a 375px phone vs a 1440px desktop. A 42vw swing on iPhone SE
 * is 157px — the blob would leave the screen entirely. Three tiers are
 * authored (mobile ≤ 480px, tablet ≤ 1024px, desktop > 1024px) and the
 * resolver interpolates between them so a resizing window gets a smooth
 * transition, not a hard jump.
 *
 * Scale is also viewport-sensitive: the canvas box is 1.68×vmin, so on a
 * 375px phone it's 630px — almost 2× the screen width. scale 1.0 there
 * would dwarf the content; mobile pulls it back to 0.55.
 */
export const BLOB_KEYS: { key: string; at: number }[] = [
  { key: "hero", at: 0.5 },
  { key: "manifesto", at: 0.5 },
  { key: "platform", at: 0.5 },
  { key: "use-cases", at: 0.5 },
  { key: "cta", at: 0.5 },
];

/** Mobile (≤ 480px): the blob is a subtle atmospheric accent — barely
    moves from centre, small scale, gentle CTA departure. The screen is
    too narrow for side-to-side travel; the blob breathes, not swings. */
export const BEATS_MOBILE: BlobBeat[] = [
  { x: 25, y: -12, scale: 0.3, opacity: 0.65, immerse: 0.0 }, // hero
  { x: -60, y: 15, scale: 0.5, opacity: 0.72, immerse: 0.55 }, // manifesto
  { x: 0, y: 0, scale: 0.9, opacity: 0.9, immerse: 0.8 }, // platform
  { x: 50, y: 50, scale: 0.4, opacity: 0.5, immerse: 0.0 }, // use-cases
  { x: 0, y: -50, scale: 2.4, opacity: 0.8, immerse: 0.1 }, // cta
];

/** Tablet (≤ 1024px): the blob has presence — moderate side-to-side travel,
    medium scale, a clear but controlled CTA departure. Not yet dramatic. */
export const BEATS_TABLET: BlobBeat[] = [
  { x: 38, y: -50, scale: 0.7, opacity: 0.7, immerse: 0.0 }, // hero
  { x: -45, y: 0, scale: 0.38, opacity: 0.78, immerse: 0.65 }, // manifesto
  { x: 0, y: 0, scale: 0.75, opacity: 0.95, immerse: 0.9 }, // platform
  { x: 0, y: 40, scale: 0.22, opacity: 0.55, immerse: 0.03 }, // use-cases
  { x: 0, y: 50, scale: 1.6, opacity: 0.85, immerse: 0.12 }, // cta
];

/** Desktop (> 1024px): full dramatic choreography — wide swings, big scale
    contrast, the CTA departs entirely off-screen. The blob is the star. */
export const BEATS_DESKTOP: BlobBeat[] = [
  { x: 22, y: 0, scale: 0.9, opacity: 0.7, immerse: 0.0 }, // hero
  { x: -25, y: -6, scale: 0.45, opacity: 0.78, immerse: 0.68 }, // manifesto
  { x: 0, y: 0, scale: 0.9, opacity: 0.95, immerse: 0.92 }, // platform
  { x: 0, y: 30, scale: 0.3, opacity: 0.55, immerse: 0.05 }, // use-cases
  { x: 0, y: 80, scale: 2.4, opacity: 0.85, immerse: 0.15 }, // cta
];

/** Breakpoints for the tier interpolation. Below MOBILE_BP → pure mobile;
    between MOBILE_BP and TABLET_BP → mobile↔tablet; between TABLET_BP and
    DESKTOP_BP → tablet↔desktop; above DESKTOP_BP → pure desktop. */
export const MOBILE_BP = 480;
export const TABLET_BP = 1024;
export const DESKTOP_BP = 1440;

/** Resolve the blob story for a given viewport width, interpolating between
    tiers so resize produces a smooth choreography transition. */
export function blobStoryForWidth(w: number): BlobAnchor[] {
  let beats: BlobBeat[];

  if (w <= MOBILE_BP) {
    beats = BEATS_MOBILE;
  } else if (w <= TABLET_BP) {
    // mobile → tablet
    const t = (w - MOBILE_BP) / (TABLET_BP - MOBILE_BP);
    beats = BEATS_MOBILE.map((m, i) => {
      const d = BEATS_TABLET[i];
      return {
        x: lerp(m.x, d.x, t),
        y: lerp(m.y, d.y, t),
        scale: lerp(m.scale, d.scale, t),
        opacity: lerp(m.opacity, d.opacity, t),
        immerse: lerp(m.immerse, d.immerse, t),
      };
    });
  } else if (w <= DESKTOP_BP) {
    // tablet → desktop
    const t = (w - TABLET_BP) / (DESKTOP_BP - TABLET_BP);
    beats = BEATS_TABLET.map((m, i) => {
      const d = BEATS_DESKTOP[i];
      return {
        x: lerp(m.x, d.x, t),
        y: lerp(m.y, d.y, t),
        scale: lerp(m.scale, d.scale, t),
        opacity: lerp(m.opacity, d.opacity, t),
        immerse: lerp(m.immerse, d.immerse, t),
      };
    });
  } else {
    beats = BEATS_DESKTOP;
  }

  return BLOB_KEYS.map((anchor, i) => ({
    key: anchor.key,
    at: anchor.at,
    beat: beats[i],
  }));
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Catmull–Rom through the beat stops, on their real (uneven) spacing.
 *
 * Interpolating each pair of neighbours on its own — even with smootherstep —
 * pins the velocity to zero at every knot, so the entity decelerates into each
 * beat, pauses, and pulls out again: N darts. A cubic whose tangents come
 * from the knots either side carries one continuous velocity across the whole
 * page, which is what turns the same waypoints into a single long wave.
 */
export function spline(
  v0: number,
  v1: number,
  v2: number,
  v3: number,
  x0: number,
  x1: number,
  x2: number,
  x3: number,
  x: number,
) {
  const span = x2 - x1 || 1;
  // divided differences, rescaled to this span: uneven spacing between stops
  // changes how fast the travel happens, not the shape of the curve
  const m1 = ((v2 - v0) / (x2 - x0 || 1)) * span;
  const m2 = ((v3 - v1) / (x3 - x1 || 1)) * span;
  const t = (x - x1) / span;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * v1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * v2 + (t3 - t2) * m2
  );
}

/**
 * The canvas box — fitted to the viewport, in JS, on every resize.
 *
 * scale 1.0 in the story means "this box"; the CTA beat goes up to 2.00 on
 * desktop and the box is cut generously (1.68 × vmin) so the story scales
 * inside it. Scale is unclamped — the authored beats are the source of truth.
 *
 * The fit has to be real re-sizing, not a CSS transform on a smaller box. A
 * transform magnifies the rendered bitmap instead of drawing it bigger, so a
 * 76vmin canvas shown at 1.9× is one 2188px picture stretched over ~4100 device
 * px: the movement stays crisp while the size is soft, which is exactly the
 * "the resizing isn't realtime like the motion" tell. Writing the box in px and
 * letting r3f's own ResizeObserver re-render into it keeps every size the entity
 * ever takes a natively drawn one.
 *
 * The blob is also clipped by its own rectangle — the camera sits 3.2 units out,
 * so at fov 45 the frustum spans only ±1.325 world units, while the vertex
 * shader pushes the surface out by a distortion VECTOR (±0.3 on each of three
 * axes, so 0.3·√3 ≈ 0.52 worst case) plus a radial displacement (±0.15) on a
 * unit sphere. The bulging limb was being sliced square off INSIDE the canvas.
 * At fov 56 the frustum reaches 3.2·tan(28°) = 1.70, which clears even the
 * simultaneous-extreme 1.67.
 *
 * What the fit does NOT let grow is the buffer. Past ENTITY_BUDGET device px the
 * box keeps scaling with the window while dpr drops below 1 to pay for it, so a
 * 4K monitor gets a proportionally larger blob at the same fill cost as a
 * laptop. The frame budget here is dominated by the 512×512-segment vertex
 * shader, which is resolution independent — a marginally softer bitmap on a very
 * large window, on a body whose whole character is soft edges, is the entire
 * price of never capping the entity's size again.
 */
export const ENTITY_FIT = 1.68;
export const ENTITY_MIN_BOX = 280;
export const ENTITY_BUDGET = 2400;

/** First paint (and the server, which has no viewport): the same number the fit
    computes, as CSS, so nothing moves when the measured value lands. */
export const ENTITY_BOX_CSS = "min(168vmin, 2400px)";
export const ENTITY_BOX_OFFSET_CSS = "calc(min(168vmin, 2400px) / -2)";

export type EntityFit = { box: number; dpr: number };

/** The entity's box for the current viewport, and the dpr that keeps its render
    buffer inside ENTITY_BUDGET. */
export function fitEntity(): EntityFit {
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  const box = Math.max(ENTITY_MIN_BOX, Math.round(vmin * ENTITY_FIT));
  const dpr = Math.min(1, Math.max(0.5, ENTITY_BUDGET / box));
  return { box, dpr };
}

/** How far the beat stops are pulled toward an even spread over the scrollable
    range, rather than sitting exactly where their sections centre. See measure(). */
export const SPREAD = 0.7;

/**
 * The landing does not scroll the window. app/layout.tsx pins <body> to
 * `h-screen overflow-hidden`, and app/page.tsx puts the whole page inside an
 * `h-screen overflow-y-auto` div — so window.scrollY is a permanent zero and a
 * story keyed off it freezes on its opening beat.
 *
 * The walk up has two traps. `overflow-x-hidden` on the landing root forces its
 * computed overflow-y from `visible` to `auto`, so the root presents itself as a
 * scroller while never actually scrolling — reading scrollTop off it returns a
 * constant zero, which looks exactly like the story snapping back to its opening
 * beat. And an inner box can cross the line by a few px of un-collapsed margin
 * that comes and goes as content mounts. So: take the OUTERMOST candidate, not
 * the first, and demand real travel rather than a hair of overflow.
 * Returns null for "the document itself".
 */
export function findScroller(): HTMLElement | null {
  const anchor = document.querySelector<HTMLElement>('[data-blob-anchor="hero"]');
  let el = anchor?.parentElement ?? null;
  let found: HTMLElement | null = null;
  while (el && el !== document.body) {
    const { overflowY } = window.getComputedStyle(el);
    const scrolls = overflowY === "auto" || overflowY === "scroll";
    if (scrolls && el.scrollHeight > el.clientHeight + 48) found = el;
    el = el.parentElement;
  }
  return found;
}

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
