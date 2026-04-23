/**
 * The entity's story: where the blob sits, how large it is and how much it
 * envelops the reader as the page scrolls — plus the arithmetic that turns
 * those waypoints into one continuous curve.
 *
 * Nothing here touches React or the DOM beyond `findScroller` and the live
 * `fitEntity` wrapper, so the choreography can be reasoned about (and tested)
 * as numbers: `blobStoryForWidth` answers a viewport width with five anchors,
 * `spline` samples the curve between two of them, `fitEntityFor` sizes the
 * canvas and the device-pixel ratio for that box.
 */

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

import { at } from "@/lib/narrow";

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
    beats = mixTiers(BEATS_MOBILE, BEATS_TABLET, (w - MOBILE_BP) / (TABLET_BP - MOBILE_BP));
  } else if (w <= DESKTOP_BP) {
    // tablet → desktop
    beats = mixTiers(BEATS_TABLET, BEATS_DESKTOP, (w - TABLET_BP) / (DESKTOP_BP - TABLET_BP));
  } else {
    beats = BEATS_DESKTOP;
  }

  return BLOB_KEYS.map((anchor, i) => ({
    key: anchor.key,
    at: anchor.at,
    beat: at(beats, i, `beat for "${anchor.key}"`),
  }));
}

/** Two authored tiers blended by `t`; they are parallel by construction, so a
    missing beat means a tier lost an entry. */
function mixTiers(from: readonly BlobBeat[], to: readonly BlobBeat[], t: number): BlobBeat[] {
  return from.map((start, i) => {
    const end = at(to, i, "target tier beat");
    return {
      x: lerp(start.x, end.x, t),
      y: lerp(start.y, end.y, t),
      scale: lerp(start.scale, end.scale, t),
      opacity: lerp(start.opacity, end.opacity, t),
      immerse: lerp(start.immerse, end.immerse, t),
    };
  });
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
export function fitEntityFor(viewportWidth: number, viewportHeight: number): EntityFit {
  const vmin = Math.min(viewportWidth, viewportHeight);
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

/** The fit for the live viewport — the pure rule above, pointed at the window. */
export function fitEntity(): EntityFit {
  return fitEntityFor(window.innerWidth, window.innerHeight);
}
