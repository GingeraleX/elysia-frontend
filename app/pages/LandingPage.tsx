"use client";

import React, { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/app/i18n/useLocale";
import { useLocalization, SUPPORTED_LANGUAGES } from "@/app/components/contexts/LocalizationContext";
import { useTheme } from "@/app/components/theme/ThemeContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowUpRight,
  Menu,
  X,
  Lock,
  Brain,
  Shield,
  Cpu,
  Sparkles,
  Server,
  Database,
  Plug,
  Globe,
  GitBranch,
  Package,
  FileText,
  Sun,
  Moon,
} from "lucide-react";
import { public_path } from "@/app/components/host";
import { resolveBrandName } from "@/app/config/brand";
import dynamic from "next/dynamic";

// Dynamically import the 3D sphere (same pattern as ChatPage)
const AbstractSphereScene = dynamic(
  () => import("@/app/components/threejs/AbstractSphere"),
  { ssr: false }
);

/** The contact channel, with the message pre-filled. The product name is
    interpolated rather than written in, so a tenant's prospect ends up asking
    about the tenant's product. `encodeURIComponent` also covers brand names
    with spaces or accents, which the hand-escaped %20s did not. */
function contactLink(text: string) {
  return `https://t.me/gingerale0x?text=${encodeURIComponent(text)}`;
}

/**
 * Cinematic editorial landing — the 3D entity is the narrative.
 * It travels a scroll-driven story arc across the sections:
 * arrival → glide → swell → observe → swing → return → depart.
 * Fully localised + white-label aware.
 */
export default function LandingPage() {
  const router = useRouter();
  const { hrefForApp } = useLocale();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  const brandName = resolveBrandName(wl);
  const logoUrl = wl.logoUrl || `${public_path}logo.svg`;

  /* Sign-in is a different document now — the workspace at "/app", addressed
     with ?page=login — instead of a view swapped inside this one. The landing
     page therefore mounts none of the app's providers, and the two trees stay
     separate the way their URLs are. */
  const goLogin = () => router.push(hrefForApp("login"));

  return (
    <div
      className="relative min-h-screen w-full bg-background text-primary overflow-x-hidden"
      style={{
        // The browser's own scroll anchoring rewrites scrollTop to keep content
        // steady when layout above the viewport changes size. On a page whose
        // whole animation is driven by scrollTop, that is a phantom scroll: the
        // entity leaps several hundred px without the wheel moving. Anything
        // that resizes is already reserved (see OracleChat's placeholder thread),
        // and this closes off the rest.
        overflowAnchor: "none",
      }}
    >
      {/* ───── Ambient backdrop (no orbs — the entity is the only blob) ───── */}
      <EnviriaBackdrop />

      {/* ───── The entity: one 3D blob, travelling the story arc ───── */}
      <BlobEntity />

      {/* NO z-index on this wrapper on purpose. A z-index would make it a
          stacking context and trap EVERY section inside one layer — then no
          block could ever pick its own side of the blob. Flattened, each
          section and each depth-classed block (.blob-behind / .blob-front in
          globals.css) competes directly with the fixed blob stage in the root
          stacking context. Depth is STATIC — the stage never changes z-index
          at runtime. The ladder: backdrop 0 < .blob-behind 10 < blob stage 20
          < .blob-front and always-front sections (hero/marquee/footer) 30 <
          platform/CTA 50 < nav 55 < veil 60. */}
      <div className="relative flex min-h-screen flex-col">
        <Nav
          brandName={brandName}
          logoUrl={logoUrl}
          onLogin={goLogin}
        />

        <Hero
          brandName={brandName}
          logoUrl={logoUrl}
          onLogin={goLogin}
        />

        <Marquee />

        <Manifesto />

        <Bento />

        <UseCases />

        <Cta onLogin={goLogin} brandName={brandName} />

        <Footer brandName={brandName} logoUrl={logoUrl} />
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Backdrop — atmosphere only. No orbs: the 3D entity is the
   single blob in the scene, so it reads unambiguously.
   ──────────────────────────────────────────────────────────── */

function EnviriaBackdrop() {
  return (
    <>
      {/* Deep atmospheric wash — deliberately flat so nothing competes with the entity */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: [
            "radial-gradient(140% 110% at 50% -10%, hsl(var(--accent) / 0.10), transparent 62%)",
            "radial-gradient(120% 100% at 50% 118%, hsl(var(--highlight) / 0.07), transparent 65%)",
          ].join(", "),
        }}
      />
      {/* Subtle grid overlay */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, hsl(var(--primary) / 0.5) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--primary) / 0.5) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage:
            "radial-gradient(ellipse 75% 65% at 50% 30%, black 40%, transparent 85%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 65% at 50% 30%, black 40%, transparent 85%)",
        }}
      />
      {/* Vignette — seats the entity in the scene instead of floating over it */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(125% 95% at 50% 45%, transparent 42%, hsl(var(--background) / 0.72) 100%)",
        }}
      />
    </>
  );
}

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

type BlobBeat = {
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
type BlobAnchor = { key: string; at: number; beat: BlobBeat };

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
const BLOB_KEYS: { key: string; at: number }[] = [
  { key: "hero",      at: 0.50 },
  { key: "manifesto", at: 0.50 },
  { key: "platform",  at: 0.50 },
  { key: "use-cases", at: 0.50 },
  { key: "cta",       at: 0.50 },
];

/** Mobile (≤ 480px): the blob is a subtle atmospheric accent — barely
    moves from centre, small scale, gentle CTA departure. The screen is
    too narrow for side-to-side travel; the blob breathes, not swings. */
const BEATS_MOBILE: BlobBeat[] = [
  { x:  25, y: -12, scale: 0.30, opacity: 0.65, immerse: 0.00 }, // hero
  { x: -60, y:  15, scale: 0.50, opacity: 0.72, immerse: 0.55 }, // manifesto
  { x:   0, y:   0, scale: 0.90, opacity: 0.90, immerse: 0.80 }, // platform
  { x:  50, y:  50, scale: 0.40, opacity: 0.50, immerse: 0.00 }, // use-cases
  { x:   0, y: -50, scale: 2.40, opacity: 0.80, immerse: 0.10 }, // cta
];

/** Tablet (≤ 1024px): the blob has presence — moderate side-to-side travel,
    medium scale, a clear but controlled CTA departure. Not yet dramatic. */
const BEATS_TABLET: BlobBeat[] = [
  { x:  38, y: -50, scale: 0.70, opacity: 0.70, immerse: 0.00 }, // hero
  { x: -45, y:   0, scale: 0.38, opacity: 0.78, immerse: 0.65 }, // manifesto
  { x:   0, y:   0, scale: 0.75, opacity: 0.95, immerse: 0.90 }, // platform
  { x:   0, y:  40, scale: 0.22, opacity: 0.55, immerse: 0.03 }, // use-cases
  { x:   0, y:  50, scale: 1.60, opacity: 0.85, immerse: 0.12 }, // cta
];

/** Desktop (> 1024px): full dramatic choreography — wide swings, big scale
    contrast, the CTA departs entirely off-screen. The blob is the star. */
const BEATS_DESKTOP: BlobBeat[] = [
  { x:  22, y:   0, scale: 0.90, opacity: 0.70, immerse: 0.00 }, // hero
  { x: -25, y:  -6, scale: 0.45, opacity: 0.78, immerse: 0.68 }, // manifesto
  { x:   0, y:   0, scale: 0.90, opacity: 0.95, immerse: 0.92 }, // platform
  { x:   0, y:  30, scale: 0.30, opacity: 0.55, immerse: 0.05 }, // use-cases
  { x:   0, y:  80, scale: 2.40, opacity: 0.85, immerse: 0.15 }, // cta
];

/** Breakpoints for the tier interpolation. Below MOBILE_BP → pure mobile;
    between MOBILE_BP and TABLET_BP → mobile↔tablet; between TABLET_BP and
    DESKTOP_BP → tablet↔desktop; above DESKTOP_BP → pure desktop. */
const MOBILE_BP = 480;
const TABLET_BP = 1024;
const DESKTOP_BP = 1440;

/** Resolve the blob story for a given viewport width, interpolating between
    tiers so resize produces a smooth choreography transition. */
function blobStoryForWidth(w: number): BlobAnchor[] {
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

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Catmull–Rom through the beat stops, on their real (uneven) spacing.
 *
 * Interpolating each pair of neighbours on its own — even with smootherstep —
 * pins the velocity to zero at every knot, so the entity decelerates into each
 * beat, pauses, and pulls out again: N darts. A cubic whose tangents come
 * from the knots either side carries one continuous velocity across the whole
 * page, which is what turns the same waypoints into a single long wave.
 */
function spline(
  v0: number, v1: number, v2: number, v3: number,
  x0: number, x1: number, x2: number, x3: number,
  x: number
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
    (2 * t3 - 3 * t2 + 1) * v1 +
    (t3 - 2 * t2 + t) * m1 +
    (-2 * t3 + 3 * t2) * v2 +
    (t3 - t2) * m2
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
const ENTITY_FIT = 1.68;
const ENTITY_MIN_BOX = 280;
const ENTITY_BUDGET = 2400;

/** First paint (and the server, which has no viewport): the same number the fit
    computes, as CSS, so nothing moves when the measured value lands. */
const ENTITY_BOX_CSS = "min(168vmin, 2400px)";
const ENTITY_BOX_OFFSET_CSS = "calc(min(168vmin, 2400px) / -2)";

type EntityFit = { box: number; dpr: number };

/** The entity's box for the current viewport, and the dpr that keeps its render
    buffer inside ENTITY_BUDGET. */
function fitEntity(): EntityFit {
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  const box = Math.max(ENTITY_MIN_BOX, Math.round(vmin * ENTITY_FIT));
  const dpr = Math.min(1, Math.max(0.5, ENTITY_BUDGET / box));
  return { box, dpr };
}

/** How far the beat stops are pulled toward an even spread over the scrollable
    range, rather than sitting exactly where their sections centre. See measure(). */
const SPREAD = 0.7;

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
function findScroller(): HTMLElement | null {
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

function BlobEntity() {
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
        const changed = !(prev &&
          Math.abs(prev.box - next.box) < 2 &&
          Math.abs(prev.dpr - next.dpr) < 0.01);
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
            const el = document.querySelector<HTMLElement>(
              `[data-blob-anchor="${key}"]`
            );
            if (!el) return acc;
            const r = el.getBoundingClientRect();
            rect = { top: r.top - frameTop + scrollPos, height: r.height };
            rects.set(key, rect);
          }
          // the scroll offset at which this fraction of the section is centred
          acc.push({ key, beat, stop: Math.max(0, rect.top + rect.height * at - vh / 2) });
          return acc;
        },
        []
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
    ro.observe(
      (scrollerRef.current?.firstElementChild as HTMLElement | null) ??
        document.body
    );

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
      const beatByKey = new Map(story.map(s => [s.key, s.beat]));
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
        get(k0.beat), get(k1.beat), get(k2.beat), get(k3.beat),
        k0.stop, k1.stop, k2.stop, k3.stop,
        pos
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
      opacity: Math.min(1, Math.max(0, along((b) => b.opacity))),
      immerse: Math.min(1, Math.max(0, along((b) => b.immerse))),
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
    let tickCount = 0;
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
      if (Math.abs(dx) < EPSILON) { cur.x = target.x; } else { cur.x += dx * LERP_FACTOR; moved = true; }

      const dy = target.y - cur.y;
      if (Math.abs(dy) < EPSILON) { cur.y = target.y; } else { cur.y += dy * LERP_FACTOR; moved = true; }

      const ds = target.scale - cur.scale;
      if (Math.abs(ds) < EPSILON) { cur.scale = target.scale; } else { cur.scale += ds * LERP_FACTOR; moved = true; }

      const dop = target.opacity - cur.opacity;
      if (Math.abs(dop) < EPSILON) { cur.opacity = target.opacity; } else { cur.opacity += dop * LERP_FACTOR; moved = true; }

      const di = target.immerse - cur.immerse;
      if (Math.abs(di) < EPSILON) { cur.immerse = target.immerse; } else { cur.immerse += di * LERP_FACTOR; moved = true; }

      // Only touch the DOM when something actually moved — style writes
      // invalidate layout, so skipping idle frames saves real battery.
      if (moved) {
        tickCount++;
        const el = layerRef.current;
        if (el) {
          el.style.transform =
            `translate3d(${cur.x}vw, ${cur.y}vh, 0) scale(${cur.scale})`;
          el.style.opacity = String(cur.opacity);
        }

        const veil = veilRef.current;
        if (veil) veil.style.opacity = String(cur.immerse * 0.55);

        raf = requestAnimationFrame(tick);
      } else {
        // Converged — stop the loop. The scroll listener wakes it.
        tickCount = 0;
        running = false;
      }
    };

    const wake = () => {
      if (!running) {
        running = true;
        tickCount = 0;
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
        <div
          className="absolute h-0 w-0"
          style={{ left: "50%", top: "50%" }}
        >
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

/* ────────────────────────────────────────────────────────────
   NAV
   ──────────────────────────────────────────────────────────── */

/* ────────────────────────────────────────────────────────────
   Dark / light toggle — icon only, no label. Flipping the mode
   re-runs writeToCssVars (through the ThemeContext effect), which
   swaps the palette for the theme's lightPalette, so the whole page —
   every bg-background / hsl(var(--accent)) surface — re-skins to the
   tenant's white-label light or dark colors. The choice goes through
   ThemeContext.setColorMode, the single canonical preference shared by
   the landing, the app shell and the login panel, so flipping it here
   is exactly equivalent to flipping it anywhere else and it persists
   across navigation. It deliberately never calls saveUserOverride,
   which would POST a theme row to the backend that an anonymous
   landing visitor has no business creating.
   ──────────────────────────────────────────────────────────── */
function ThemeToggle() {
  const { t } = useLocalization();
  const { theme, setColorMode } = useTheme();
  const isLight = theme.colors.mode === "light";
  const toggle = () => setColorMode(isLight ? "dark" : "light");
  const label = isLight ? t("landing.themeToDark") : t("landing.themeToLight");

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="surface-glass flex h-8 w-8 items-center justify-center rounded-full text-secondary transition-colors hover:text-primary"
    >
      {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function Nav({
  brandName,
  logoUrl,
  onLogin,
}: {
  brandName: string;
  logoUrl: string;
  onLogin: () => void;
}) {
  const { t, prefs } = useLocalization();
  // The public switcher changes the document, not just this render: the URL,
  // <html lang>, the title and the hreflang cluster are all chosen on the
  // server, and only a navigation moves them together with the text.
  const { setLocale } = useLocale();

  /* One list, two renderings: the desktop pill and the mobile drawer read the
     same four anchors — numbered here so the drawer can show them editorially
     the way the rest of the page numbers its sections — so they never drift. */
  const links = [
    { href: "#manifesto", label: t("landing.navManifesto"), n: "01" },
    { href: "#platform",  label: t("landing.navPlatform"),  n: "02" },
    { href: "#use-cases", label: t("landing.navUseCases"),  n: "03" },
    { href: "#cta",       label: t("landing.navContacts"),  n: "04" },
  ];

  /* Below md the section pill and the two CTAs don't fit beside the brand, so
     they collapse into a drawer hung off the hamburger. It's local state, not a
     route: opening it must not scroll, and it closes three ways — the toggle,
     Escape, and a pointer-down anywhere outside the bar. */
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [menuOpen]);

  // z-55: above the platform/CTA sections (z-50) so the bar survives them
  // scrolling past, and above the static blob stage (z-20). The frost lives on
  // an inner layer, NOT on <nav>: a backdrop-filter on the nav would make it a
  // backdrop root and silently kill the glass on both the language chip and the
  // drawer hanging below it — their own backdrop-filter would have nothing left
  // to sample. Keeping <nav> filter-free leaves the document root as their
  // backdrop, so the frost on all three is real.
  return (
    <nav
      ref={navRef}
      className="sticky top-0 z-[55] w-full border-b border-border/30"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-background/55 backdrop-blur-xl"
      />

      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4 lg:px-12">
        <div className="flex items-center gap-3">
          <Mark logoUrl={logoUrl} brandName={brandName} />
          <div className="flex flex-col leading-none">
            <span className="font-display-italic text-2xl text-primary">
              {brandName}
            </span>
            <span className="font-mono-soft text-[9px] uppercase tracking-[0.3em] text-secondary/70 mt-1">
              {t("landing.privateAIStudio")}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-1 rounded-full border border-border/40 bg-background_alt/60 px-2 py-1.5 backdrop-blur-md">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-mono-soft rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] text-secondary transition-colors hover:bg-foreground_alt/60 hover:text-primary"
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Dark / light — an icon-only glass chip, first in the group so it
              pairs with the language chip beside it (and, below md where the
              two CTAs hide, with the hamburger). It flips colors.mode, so the
              whole page re-skins to the tenant's white-label light or dark
              palette. See ThemeToggle. */}
          <ThemeToggle />

          {/* Language — a compact glass chip carrying just the code. The globe
              is gone: at this size it was decoration, and without it the chip
              reads as one of the page's glass surfaces (the same surface-glass
              the bento tiles and CTA stats wear) rather than a control bolted
              on. Both the trigger and its menu use that surface. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("landing.language")}
                className="surface-glass flex h-8 items-center rounded-full px-2.5 font-mono-soft text-[11px] uppercase tracking-[0.16em] text-secondary transition-colors hover:text-primary"
              >
                {prefs.language}
              </button>
            </DropdownMenuTrigger>
            {/* bg-transparent is load-bearing: it cancels the opaque
                bg-background_alt the Radix content ships with (twMerge
                dedupes the two bg utilities, which it cannot do against
                surface-glass), leaving the shared .surface-glass token —
                the exact glass the platform cards use — to paint the panel.
                z-[70] lifts this body-level portal clear of the z-[55] nav
                and the drawer hanging off it. The frost itself depends on the
                global [data-radix-popper-content-wrapper] rule in globals.css:
                Radix hangs this content off a wrapper carrying an inline
                will-change: transform (at devicePixelRatio >= 1.5), which makes
                it a backdrop root and would flatten the blur into a plain
                translucent panel. */}
            <DropdownMenuContent
              align="end"
              className="surface-glass z-[70] min-w-[150px] rounded-xl bg-transparent p-1.5"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <DropdownMenuItem
                  key={lang.value}
                  onClick={() => setLocale(lang.value)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm ${
                    lang.value === prefs.language ? "text-accent" : "text-primary"
                  }`}
                >
                  <span>{lang.nativeLabel}</span>
                  <span className="font-mono-soft text-[10px] uppercase tracking-[0.16em] text-secondary">
                    {lang.value}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="sm"
            className="hidden md:inline-flex"
            onClick={onLogin}
          >
            {t("landing.signIn")}
          </Button>
          <Button
            variant="accept"
            size="sm"
            className="hidden md:inline-flex"
            onClick={onLogin}
          >
            {t("landing.getStarted")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>

          {/* Hamburger — mobile only, in the same glass chip family as the
              language selector so the two sit together as a pair. */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t("landing.menu")}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            className="surface-glass flex h-8 w-8 items-center justify-center rounded-full text-secondary transition-colors hover:text-primary md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* The drawer. absolute (not fixed) so the sticky <nav> is its containing
          block and top-full drops it exactly under the bar, scrolling away with
          the page like everything else in the nav. Rendered only below md and
          only while open; a tap on any entry closes it and lets the anchor
          scroll the inner container to that section. */}
      {menuOpen && (
        <div
          id="landing-mobile-menu"
          className="absolute left-0 right-0 top-full md:hidden"
        >
          <div className="mx-auto max-w-[1400px] px-6 pb-4 lg:px-12">
            {/* fade-in sits on the glass panel itself, never on an ancestor —
                an animated opacity/transform up the tree forms a backdrop root
                and silently kills this panel's backdrop-filter. Mirrors the
                language dropdown, whose content Radix animates directly. */}
            <div className="fade-in surface-glass rounded-2xl p-3">
              <div className="flex flex-col">
                {links.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="group flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-foreground_alt/50"
                  >
                    <span className="font-mono-soft text-[11px] tracking-[0.18em] text-secondary/60">
                      {l.n}
                    </span>
                    <span className="font-display-italic text-2xl text-primary">
                      {l.label}
                    </span>
                    <ArrowUpRight className="ml-auto h-4 w-4 text-secondary/50 transition-colors group-hover:text-accent" />
                  </a>
                ))}
              </div>

              <div className="my-2 h-px bg-border/40" />

              <div className="flex flex-col gap-2 px-1 pb-1">
                <Button
                  variant="ghost"
                  className="justify-start px-3 text-secondary hover:text-primary"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogin();
                  }}
                >
                  {t("landing.signIn")}
                </Button>
                <Button
                  variant="accept"
                  className="justify-between px-4"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogin();
                  }}
                >
                  {t("landing.getStarted")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

function Mark({ logoUrl, brandName }: { logoUrl: string; brandName: string }) {
  return (
    <div className="relative grid h-10 w-10 place-items-center">
      <div
        aria-hidden
        className="absolute inset-0 rounded-xl opacity-80"
        style={{ background: "linear-gradient(135deg, hsl(var(--accent)) 0%, hsl(var(--highlight)) 100%)" }}
      />
      <div className="absolute inset-[2px] rounded-[10px] bg-background_alt/90 backdrop-blur-md" />
      <img
        src={logoUrl}
        alt={brandName}
        className="relative h-4 w-4"
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   HERO — asymmetric, with immersive data visualizations
   ──────────────────────────────────────────────────────────── */

function Hero({
  brandName,
  logoUrl,
  onLogin,
}: {
  brandName: string;
  logoUrl: string;
  onLogin: () => void;
}) {
  const { t } = useLocalization();

  // z-30: whole section above the static blob stage (z-20) — the entity
  // travels BEHIND the hero copy and the Oracle card.
  return (
    <section
      data-blob-anchor="hero"
      className="relative z-30 px-6 lg:px-12 pt-20 pb-28 overflow-hidden"
    >
      <div className="mx-auto grid max-w-[1400px] grid-cols-12 gap-8">
        {/* Big lockup */}
        <div className="col-span-12 lg:col-span-7 stagger relative z-10">
          {/* Status pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/8 px-3 py-1.5 backdrop-blur-md">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
            </span>
            <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-accent">
              {t("landing.tagline")}
            </span>
          </div>

          {/* Editorial heading */}
          <h1 className="mt-8 text-balance tracking-[-0.03em] leading-[0.95] text-primary">
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">
              {t("landing.heroLine1")}
            </span>
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">
              {t("landing.heroLine2")}
            </span>
            <span className="block text-[clamp(2.8rem,9vw,7.5rem)]">
              <span className="font-display-italic text-enviria">
                {t("landing.heroLine3")}
              </span>
              <span className="text-accent">.</span>
            </span>
          </h1>

          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-secondary">
            {t("landing.heroDesc")}
          </p>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary/70">
            {t("landing.heroSubDesc")}
          </p>

          <div className="mt-12 flex flex-wrap gap-3">
            <Button
              variant="accept"
              size="lg"
              className="h-11 px-6 text-[15px] shadow-[0_8px_24px_-12px_hsl(76_88%_64%/0.55)] hover:shadow-[0_10px_30px_-10px_hsl(76_88%_64%/0.7)]"
              onClick={onLogin}
            >
              {t("landing.tryFree")}
              <ArrowUpRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11 px-6 text-[15px]"
              onClick={() =>
                window.open(
                  contactLink(`Hi, I have a question about ${brandName}`),
                  "_blank"
                )
              }
            >
              {t("landing.contactSales")}
            </Button>
          </div>
        </div>

        {/* The Oracle — chat-first, evidence-backed answers */}
        <div className="col-span-12 lg:col-span-5 relative z-10">
          <OracleChat brandName={brandName} logoUrl={logoUrl} />
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────
   THE ORACLE — the hero mockup.

   Chat-first, because that is the product. But these are not
   "summarise this PDF" questions. They are the ones a person with
   a role cannot get answered anywhere else, and each one belongs
   to somebody: the CEO asking which top account is bleeding, HR
   asking whether employee data may train a model at all, the
   support lead asking which defect costs the most, marketing
   asking what the competition charges while nobody watches our
   COGS leave the building. Twelve of them, drawn at random.

   The chrome says who is asking and what was allowed to answer.
   A ROLE pill, because the same product is a different tool per
   seat — and a SCOPE marker, because that is the whole promise:
   most of this runs PRIVATE, on data that never leaves, and the
   one case that reaches the PUBLIC web does it for a price list
   and nothing else. Citations sit in the footer with the file and
   the page, so every number on screen is somewhere written down.
   And the eval score is the honest part — one case cannot be
   verified yet, says so, and only earns a score when a human
   votes on it.

   Each case borrows the anatomy of a display the chat really
   renders — BarDisplay, ScatterOrLineDisplay, HistogramDisplay,
   AggregationDisplay's table, ProductCard's catalogue tile, the
   Document display's cited passage, TicketDisplay's queue — and
   all twelve share the ChartCard chrome, so the set reads as one
   system rather than twelve demos.

   The agentic trace stays deliberately small: it is provenance,
   not decoration. The visualisation carries the punch.
   ──────────────────────────────────────────────────────────── */

const ORACLE_COUNT = 12;

/** Which side of the wall each case's data lives on. Drives the scope marker's
    icon and colour; the wording itself is translated (oracle{N}Scope). */
type OracleScope = "private" | "public" | "hybrid";

const ORACLE_SCOPES: OracleScope[] = [
  "private", // 01 CEO       — CRM × ERP × tickets
  "private", // 02 Sales     — product telemetry × support
  "private", // 03 CFO       — finance actuals
  "private", // 04 COO       — operations
  "private", // 05 Product   — ERP × returns
  "private", // 06 RevOps    — CRM deals
  "private", // 07 CEO       — finance
  "private", // 08 Product   — catalogue
  "private", // 09 HR        — the most sensitive documents there are
  "private", // 10 Support   — ticket queue × logs
  "hybrid",  // 11 Marketing — public price lists × private COGS
  "private", // 12 PM        — pricing history
];

/** Cases whose answer CANNOT be verified from data yet, so the only evidence
    available is a human vote — which is what raises the eval score. */
const ORACLE_UNVERIFIED = new Set([11]);

/**
 * Rotation is random, and never repeats the case just shown: a shuffle that can
 * land back on itself reads as a stutter, and with twelve cases the reader
 * should meet a different seat every time they look up.
 */
function nextOracleIdx(from: number): number {
  if (ORACLE_COUNT < 2) return from;
  return (from + 1 + Math.floor(Math.random() * (ORACLE_COUNT - 1))) % ORACLE_COUNT;
}

/** i18n arrays are stored as JSON strings — same pattern as marqueeItems */
function parseList(raw: string, fallback: string[]): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable aggregation: one row per line, one cell per column. */
function parseTable(raw: string, fallback: string[][]): string[][] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[][]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable catalogue: mirrors ProductPayload's shape. */
type CatalogueItem = {
  name: string;
  brand: string;
  price: number;
  rating: number;
  tag: string;
  margin: number;
};

function parseCatalogue(raw: string, fallback: CatalogueItem[]): CatalogueItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CatalogueItem[]) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * A mockable document citation: mirrors what the chat's Document display shows
 * when an answer comes out of a file — the passage, where it lives, and which
 * clause wins when two of them disagree. `mark` is the substring the reader's
 * eye should land on, highlighted in place rather than paraphrased above.
 */
type DocumentItem = {
  file: string;
  page: string;
  text: string;
  mark: string;
  /** "prevale" | "superata" — the verdict chip, already translated */
  verdict: string;
  wins: boolean;
};

function parseDocuments(raw: string, fallback: DocumentItem[]): DocumentItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DocumentItem[]) : fallback;
  } catch {
    return fallback;
  }
}

/** A mockable ticket row: id, subject, severity, and what it costs per month. */
type TicketItem = {
  id: string;
  subject: string;
  sev: string;
  cost: string;
};

function parseTickets(raw: string, fallback: TicketItem[]): TicketItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TicketItem[]) : fallback;
  } catch {
    return fallback;
  }
}

type OraclePhase =
  | "question"
  | "trace"
  | "evidence"
  | "answer"
  | "hold"
  | "exit";

/**
 * The beat sheet. One beat arrives at a time, and each beat only schedules its
 * successor once the previous one is genuinely finished — so the thread always
 * reads in order, nothing snaps in ahead of its turn, and the next question can
 * never be glimpsed while the current answer is still on screen.
 */
const ORACLE_FLOW: OraclePhase[] = [
  "question",
  "trace",
  "evidence",
  "answer",
  "hold",
  "exit",
];

/** has the thread reached — or already moved past — this beat? */
const atLeast = (phase: OraclePhase, goal: OraclePhase) =>
  ORACLE_FLOW.indexOf(phase) >= ORACLE_FLOW.indexOf(goal);

/**
 * Characters per second. Comfortable reading is roughly four words a second,
 * and a reply you cannot skim until it is finished is a reply you skip — so the
 * answer is paced to be read while it lands. The question is only ever scanned,
 * so it is allowed to snap in.
 */
const QUESTION_CPS = 40;
const ANSWER_CPS = 27;

/**
 * Typewriter. Types while `run` is on, freezes while it is off: a reply that is
 * fading out must stay fully written instead of un-typing itself. Timing is
 * dt-based, so it runs identically at 60Hz, 144Hz or under load.
 */
function useTyped(full: string, run: boolean, cps = ANSWER_CPS) {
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
 * Continuous typing across styled segments, so the answer keeps its accented
 * money phrase without the caret ever hopping a style boundary.
 */
function typedSegments(count: number, parts: string[]): string[] {
  const out: string[] = [];
  let left = count;
  for (const part of parts) {
    out.push(part.slice(0, Math.max(0, left)));
    left -= part.length;
  }
  return out;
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
function TypedText({
  sizer,
  typed,
  done,
  className,
  caretClassName,
}: {
  /** the complete message, styled exactly as it will finally read */
  sizer: React.ReactNode;
  /** the prefix written so far */
  typed: React.ReactNode;
  done: boolean;
  className: string;
  caretClassName: string;
}) {
  return (
    <div className="grid">
      <p
        aria-hidden
        className={`invisible col-start-1 row-start-1 select-none ${className}`}
      >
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

/** The hero mockup. Its header wears the tenant's identity, so that comes in as props. */
function OracleChat({
  brandName,
  logoUrl,
}: {
  brandName: string;
  logoUrl: string;
}) {
  const { t } = useLocalization();
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<OraclePhase>("question");

  /* Open on a random seat, and never the same one twice in a row.
     Drawn in an effect rather than in the initialiser on purpose: this is a
     client component that Next still renders on the server, and a random value
     inside useState would not match between the two — a hydration error for
     something purely decorative. The effect lands before the first characters
     are on screen, so what the reader sees is a question beginning, not two. */
  useEffect(() => {
    setIdx(Math.floor(Math.random() * ORACLE_COUNT));
  }, []);

  const n = idx + 1;
  /** which side of the wall this case's data lives on */
  const scope = ORACLE_SCOPES[idx] ?? "private";
  const traceSteps = parseList(t(`landing.oracle${n}Trace`), []);
  const questionFull = t(`landing.oracle${n}Question`);
  // a tuple, so it can be spread straight into answerBody
  const answerParts: [string, string, string] = [
    `${t(`landing.oracle${n}Lead`)} `,
    t(`landing.oracle${n}Highlight`),
    t(`landing.oracle${n}Tail`),
  ];

  const question = useTyped(questionFull, phase === "question", QUESTION_CPS);
  const answer = useTyped(answerParts.join(""), atLeast(phase, "answer"));
  const [aLead, aHighlight, aTail] = typedSegments(answer.count, answerParts);

  /** one paragraph, three voices — used for both the sizer and the typed
      prefix, so the two copies are metrically identical and wrap the same */
  const answerBody = (lead: string, highlight: string, tail: string) => (
    <>
      {lead}
      <span className="font-medium text-accent">{highlight}</span>
      {tail}
    </>
  );

  /* The thread, rendered twice: once in its finished state as an invisible
     placeholder, and once live laid over it. The placeholder is what lets the
     card open at its full height and have the beats arrive inside it, instead
     of each one pushing everything below it down the page — which also dragged
     the blob's beat stops along, since those are measured from section boxes.
     Its own animations are switched off: it only exists to hold the geometry,
     and with nothing animating it is exactly the thread's final layout. None of
     those animations touch a layout property — they are all opacity/transform —
     so this is not what keeps the height stable; it is what stops an infinite
     `pulse-ring` ticking forever on content nobody will see. The `!` is
     deliberate: the utility already wins on emission order, but nothing about
     the placeholder should hinge on which rule Tailwind happens to print last. */
  const thread = (placeholder: boolean) => {
    const shown = (beat: OraclePhase) => placeholder || atLeast(phase, beat);
    return (
      <div
        aria-hidden={placeholder || undefined}
        className={`col-start-1 row-start-1 bg-background/25 px-4 py-4 transition-opacity duration-[650ms] ease-out ${
          placeholder
            ? "invisible select-none [&_*]:!animate-none"
            : phase === "exit"
            ? "opacity-0"
            : "opacity-100"
        }`}
      >
        {/* ── The question, typed ── */}
        <div className="flex min-h-[52px] justify-end">
          <div
            key={idx}
            className="oracle-in max-w-[92%] rounded-xl rounded-br-sm border border-accent/30 bg-accent/12 px-3 py-2"
          >
            <TypedText
              className="text-[12px] leading-snug text-primary"
              caretClassName="bg-accent"
              sizer={questionFull}
              typed={placeholder ? questionFull : question.text}
              done={placeholder || question.done}
            />
          </div>
        </div>

        {/* ── Agentic trace: the decision path, kept quiet ── */}
        {shown("trace") && (
          <div className="oracle-in mt-3 min-h-[68px]">
            <AgentTrace steps={traceSteps} />
          </div>
        )}

        {/* ── The evidence ──
              Mounted exactly when its beat arrives, so every draw-in animates
              in front of the reader instead of finishing behind a fade. */}
        {shown("evidence") && (
          <div className="oracle-in mt-3">
            <ChartCard
              title={t(`landing.oracle${n}ChartTitle`)}
              desc={t(`landing.oracle${n}ChartDesc`)}
              chips={parseList(t(`landing.oracle${n}ChartChips`), [])}
              metric={t(`landing.oracle${n}Metric`)}
              unit={t(`landing.oracle${n}Unit`)}
              axis={t(`landing.oracle${n}ChartAxis`)}
              flag={t(`landing.oracle${n}ChartFlag`)}
            >
              <OracleViz idx={idx} />
            </ChartCard>
          </div>
        )}

        {/* ── The answer, typed ── */}
        {shown("answer") && (
          <div className="oracle-in mt-3 flex min-h-[100px] justify-start">
            <div className="max-w-[96%] rounded-xl rounded-bl-sm border border-border/50 bg-background_alt/55 px-3 py-2.5">
              <TypedText
                className="text-[12px] leading-relaxed text-primary/90"
                caretClassName="bg-accent/70"
                sizer={answerBody(...answerParts)}
                typed={
                  placeholder
                    ? answerBody(...answerParts)
                    : answerBody(aLead, aHighlight, aTail)
                }
                done={placeholder || answer.done}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  /* ── The sequencer ──
        idx and phase always change in the same commit, so a fresh question can
        never render while still wearing the previous answer's phase. */
  useEffect(() => {
    const after = (next: OraclePhase, ms: number) =>
      window.setTimeout(() => setPhase(next), ms);
    let timer = 0;

    // never move on from a beat that is still being written
    const ready =
      (phase !== "question" || question.done) &&
      (phase !== "answer" || answer.done);

    if (ready) {
      if (phase === "question") {
        timer = after("trace", 520);
      } else if (phase === "trace") {
        // one provenance line at a time, then the conclusion settles
        timer = after("evidence", 300 + traceSteps.length * 260);
      } else if (phase === "evidence") {
        // let the chart finish drawing before the reply starts typing
        timer = after("answer", 1250);
      } else if (phase === "answer") {
        timer = after("hold", 620);
      } else if (phase === "hold") {
        timer = after("exit", 2800);
      } else {
        // exit: the whole thread has to be gone before the next one exists
        timer = window.setTimeout(() => {
          setPhase("question");
          setIdx(nextOracleIdx);
        }, 700);
      }
    }

    return () => window.clearTimeout(timer);
  }, [phase, idx, question.done, answer.done, traceSteps.length]);

  return (
    <div className="surface-glass relative rounded-2xl overflow-hidden lg:translate-y-6">
      {/* ── Header: who is asking, and what was allowed to answer ──
            The tenant's own identity, not a generic assistant glyph: the
            white-label logo and brand name, because from the reader's side of
            the glass this IS the product. Beside it the ROLE pill — the same
            installation is a different tool for a CEO, an HR lead or a support
            manager, and the case below only means something once you know whose
            desk it belongs to. On the right the SCOPE: a lock for the private
            data that never leaves, a globe for the one case that goes out to
            the public web, both when a public price list is joined to a private
            cost.

            The img takes the exact 14px slot the icon had, so the row is no
            taller and the document no longer — this card's height is what the
            blob's beat stops are measured from, and churn here shows up as the
            entity moving on its own. Every element in this row is 8–9px text or
            a 10px icon, which is what keeps that true. alt="" is deliberate:
            the name is right beside it, and having a screen reader say the
            brand twice is worse than saying it once. */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/40 bg-background/40">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={logoUrl}
            alt=""
            aria-hidden
            className="h-3.5 w-3.5 shrink-0 object-contain"
          />
          <span className="shrink-0 font-display-italic text-[15px] text-primary">
            {brandName}
          </span>
          <span className="shrink-0 rounded-full border border-accent/35 bg-accent/10 px-2 py-[1px] font-mono-soft text-[8px] uppercase tracking-[0.18em] text-accent">
            {t(`landing.oracle${n}Role`)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {scope !== "private" && (
            <Globe
              className={`h-2.5 w-2.5 ${
                scope === "hybrid" ? "text-secondary/55" : "text-accent"
              }`}
            />
          )}
          <Lock
            className={`h-2.5 w-2.5 ${
              scope === "hybrid" ? "text-accent" : "text-secondary/55"
            }`}
          />
          <span className="font-mono-soft text-[9px] uppercase tracking-[0.16em] text-secondary/70">
            {t(`landing.oracle${n}Scope`)}
          </span>
        </div>
      </div>

      {/* ── Body ──
            The thread is rendered twice into ONE grid cell: underneath, an
            invisible copy of it in its finished state, which reserves the full
            height; on top, the live one, filling that space in as the beats
            arrive. So the card opens already as tall as it will ever be and the
            conversation grows inside its own frame instead of pushing the rest
            of the page down — which also used to drag the blob's beat stops
            along with it, since those are measured from section boxes. The live
            copy fades out on "exit", before the next question exists, so two
            answers can never share the screen. */}
      <div className="grid">
        {thread(true)}
        {thread(false)}
      </div>

      {/* ── Footer: where it came from, and how far to trust it ──
            Two facts every answer in the product carries, and the only two the
            old chrome (a slogan and a region id) pretended to cover. Left: the
            CITATIONS — file, page, row — because a number nobody can go and
            read is a number nobody should act on. Right: the EVAL score, and on
            the one case the data cannot settle yet, the human vote that creates
            it. Both sides stay ONE row and the citations truncate: this card's
            height is what the blob's beat stops are measured from, so a footer
            that wraps would move the entity. */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 border-t border-border/30 bg-background/40">
        <span className="flex min-w-0 items-center gap-1.5">
          <FileText className="h-2.5 w-2.5 shrink-0 text-secondary/50" />
          <span className="shrink-0 font-mono-soft text-[8px] uppercase tracking-[0.16em] text-secondary/45">
            {t("landing.oracleSourcesLabel")}
          </span>
          <span className="truncate font-mono-soft text-[9px] text-secondary/70">
            {t(`landing.oracle${n}Sources`)}
          </span>
        </span>
        <EvalChip
          key={n}
          score={t(`landing.oracle${n}Eval`)}
          unverified={ORACLE_UNVERIFIED.has(idx)}
          revealed={atLeast(phase, "answer")}
        />
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   EVAL — the score every answer carries, and the vote that
   creates one when the data cannot.

   The product ships an evaluation dashboard and a feedback loop
   behind it: answers are scored, and a human can settle the ones
   the data cannot. This is that mechanic, in one 9px row.

   Eleven cases simply state the score they were verified against.
   The twelfth admits there is no evidence yet — a forecast past
   the last real month is a projection, not a finding — and offers
   the vote. The vote is cast on its own, once the reply has
   landed, and the score that appears is a modest one: a single
   human opinion is worth 0.62, not 0.99, and pretending
   otherwise would undo the only reason the row is credible.
   ──────────────────────────────────────────────────────────── */

function EvalChip({
  score,
  unverified,
  revealed,
}: {
  /** the score as written in the copy — already locale-formatted */
  score: string;
  /** this case's answer cannot be checked against data yet */
  unverified: boolean;
  /** the reply has landed, so the reader is looking at the footer */
  revealed: boolean;
}) {
  const { t } = useLocalization();
  const [voted, setVoted] = useState(false);

  /* Cast once, after the answer has finished typing: the reader watches the
     reply admit it cannot be verified, then watches somebody settle it. */
  useEffect(() => {
    if (!unverified || !revealed || voted) return;
    const id = window.setTimeout(() => setVoted(true), 1100);
    return () => window.clearTimeout(id);
  }, [unverified, revealed, voted]);

  /* The glyphs are text, not icons: at 10px a lucide arrow is a smudge, and a
     triangle reads at any size. Everything in this row is 9px so the footer's
     height never moves between cases. */
  if (!unverified) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 font-mono-soft text-[9px] text-secondary/70">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
        {t("landing.oracleEvalLabel")} {score}
      </span>
    );
  }

  if (!voted) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 font-mono-soft text-[9px] text-secondary/60">
        {t("landing.oracleEvalUnverified")}
        <span className="text-accent/80">▲</span>
        <span className="text-secondary/30">▼</span>
      </span>
    );
  }

  return (
    <span className="oracle-in flex shrink-0 items-center gap-1.5 font-mono-soft text-[9px] text-accent">
      <span>▲</span>
      {t("landing.oracleEvalLabel")} {score}
    </span>
  );
}

/* ────────────────────────────────────────────────────────────
   CHART CARD — the chrome the product itself renders in chat.
   Anatomy lifted straight off BarDisplay / HistogramDisplay /
   AggregationDisplay (see app/components/chat/displays/ChartTable):
   title, description, a dot-prefixed chip per aggregate, a
   separator, the plot, then the axis note. Every case uses it, so
   twelve different visualisations read as one system.
   ──────────────────────────────────────────────────────────── */

function ChartCard({
  title,
  desc,
  chips,
  metric,
  unit,
  axis,
  flag,
  children,
}: {
  title: string;
  desc: string;
  chips: string[];
  metric: string;
  unit: string;
  axis: string;
  flag?: string;
  children: React.ReactNode;
}) {
  const { t } = useLocalization();

  return (
    <div className="rounded-xl border border-border/50 bg-background/55 p-3">
      {/* what was measured, and what it amounts to */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] leading-tight text-primary">
            {title}
          </p>
          <p className="mt-[3px] text-[9px] leading-snug text-secondary/75">
            {desc}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className="font-display-italic text-enviria text-[26px] leading-none tracking-tight">
            {metric}
          </span>
          <span className="font-mono-soft mt-[3px] text-[8px] uppercase tracking-[0.14em] text-secondary/70">
            {unit}
          </span>
        </div>
      </div>

      {/* the aggregate chips — BarDisplay's "Data Points / Series" row */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {chips.map((c) => (
          <span
            key={c}
            className="flex items-center gap-1 font-mono-soft text-[8px] uppercase tracking-[0.12em] text-secondary/60"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-highlight/80" />
            {c}
          </span>
        ))}
        <span className="ml-auto shrink-0 font-mono-soft text-[8px] uppercase tracking-[0.18em] text-secondary/40">
          {t("landing.oracleEvidence")}
        </span>
      </div>

      <div className="my-2.5 h-px w-full bg-border/50" />

      {/* the plot — one fixed well, so no case ever resizes the card */}
      <div className="flex h-[104px] items-center">{children}</div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="font-mono-soft shrink-0 text-[8px] uppercase tracking-[0.16em] text-secondary/45">
          {axis}
        </span>
        {flag && (
          <span className="font-mono-soft truncate text-right text-[8px] uppercase tracking-[0.14em] text-accent/85">
            {flag}
          </span>
        )}
      </div>
    </div>
  );
}

/** One visualisation per question, in the order of the copy. */
function OracleViz({ idx }: { idx: number }) {
  switch (idx) {
    case 0:
      return <MarginInversionChart />;
    case 1:
      return <ChurnPrecursorChart />;
    case 2:
      return <CompoundingLossChart />;
    case 3:
      return <LeverageQuadrantChart />;
    case 4:
      return <LineMarginChart />;
    case 5:
      return <PricePositionHistogram />;
    case 6:
      return <ConcentrationTable />;
    case 7:
      return <CatalogueStrip />;
    case 8:
      return <DocumentCitation />;
    case 9:
      return <TicketStack />;
    case 10:
      return <PublicPrivateSplit />;
    default:
      return <ForecastCone />;
  }
}

/* ────────────────────────────────────────────────────────────
   AGENT TRACE — the decision tree, rendered as provenance
   ──────────────────────────────────────────────────────────── */

function AgentTrace({ steps }: { steps: string[] }) {
  const { t } = useLocalization();
  const sources = steps.slice(0, -1);
  const conclusion = steps[steps.length - 1];

  return (
    <div className="flex items-start gap-2.5">
      {/* The spine of the tree */}
      <div className="relative mt-1 flex flex-col self-stretch">
        <span className="absolute left-[3px] top-1 bottom-1 w-px bg-border/70" />
      </div>

      <div className="flex flex-col gap-[3px]">
        <span className="font-mono-soft mb-0.5 flex items-center gap-1.5 text-[8px] uppercase tracking-[0.2em] text-secondary/45">
          <GitBranch className="h-2.5 w-2.5" />
          {t("landing.oracleTraceLabel")}
        </span>
        {sources.map((s, i) => (
          <span
            key={i}
            className="trace-step flex items-center gap-1.5 font-mono-soft text-[9px] text-secondary/65"
            style={{ animationDelay: `${i * 0.26}s` }}
          >
            <span className="relative z-10 h-[5px] w-[5px] shrink-0 rounded-full bg-accent/70 ring-2 ring-background" />
            {s}
          </span>
        ))}
        {conclusion && (
          <span
            className="trace-step mt-0.5 flex items-center gap-1.5 font-mono-soft text-[9px] text-accent"
            style={{ animationDelay: `${sources.length * 0.26}s` }}
          >
            <span className="relative z-10 h-[5px] w-[5px] shrink-0 rounded-full bg-accent ring-2 ring-background" />
            {conclusion}
          </span>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   EVIDENCE CHARTS — one per question, each drawn on reveal.
   Plain SVG/CSS, no chart library: crisp, themeable, instant.
   ──────────────────────────────────────────────────────────── */

/** 01 · Cost-to-serve inversion. The bar that goes left is the point. */
function MarginInversionChart() {
  // net contribution €/mo, in thousands. Nordwind is the only negative.
  const rows = [
    { name: "Meridian", v: 8.4, from: 1, to: 1 },
    { name: "Kestrel", v: 6.1, from: 2, to: 4 },
    { name: "Nordwind", v: -2.1, from: 3, to: 31 },
    { name: "Aventine", v: 4.9, from: 4, to: 6 },
    { name: "Solstice", v: 3.7, from: 5, to: 9 },
  ];
  const max = 8.4;

  return (
    <div className="w-full space-y-[6px] self-start pt-1">
      {rows.map((r, i) => {
        const negative = r.v < 0;
        const width = (Math.abs(r.v) / max) * 46; // half-width, % of the track
        const inverted = r.to > r.from * 3;
        return (
          <div key={r.name} className="flex items-center gap-2">
            <span
              className={`w-[62px] shrink-0 truncate text-[9px] ${
                negative ? "font-medium text-primary" : "text-secondary/70"
              }`}
            >
              {r.name}
            </span>

            {/* Diverging track around a zero axis */}
            <div className="relative h-[7px] flex-1 rounded-full bg-background_alt/70">
              <span className="absolute left-1/2 top-[-2px] bottom-[-2px] w-px bg-border" />
              <span
                className="chart-bar absolute top-0 h-full rounded-full"
                style={{
                  ...(negative
                    ? { right: "50%", transformOrigin: "right center" }
                    : { left: "50%", transformOrigin: "left center" }),
                  width: `${width}%`,
                  animationDelay: `${i * 0.09}s`,
                  background: negative
                    ? "linear-gradient(270deg, hsl(var(--error)), hsl(var(--error) / 0.55))"
                    : "linear-gradient(90deg, hsl(var(--accent) / 0.55), hsl(var(--highlight)))",
                }}
              />
            </div>

            {/* The punchline: revenue rank vs. real-margin rank */}
            <span
              className={`w-[52px] shrink-0 text-right font-mono-soft text-[9px] ${
                inverted ? "text-error" : "text-secondary/55"
              }`}
            >
              #{r.from}
              {inverted ? " → " : " · "}
              {inverted ? `#${r.to}` : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 02 · Three accounts decaying on the same curve, toward the same cliff. */
function ChurnPrecursorChart() {
  const { t } = useLocalization();
  const lines = [
    "M0,12 C42,14 74,20 110,32 C146,44 180,58 214,68",
    "M0,20 C46,21 78,28 114,40 C150,52 182,62 214,72",
    "M0,7 C36,11 66,22 102,36 C140,50 176,60 214,64",
  ];
  const risk = [94, 88, 81];

  return (
    <div className="relative w-full">
      {/* The card is far wider than the 300-unit plot, so the geometry is
          allowed to stretch on x while strokes stay hairline. Labels ride on
          top as HTML: the box is exactly 82px tall for an 82-unit viewBox, so
          one user unit is one CSS pixel vertically and the mapping is exact. */}
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        {/* baseline */}
        <line
          x1="0" y1="78" x2="300" y2="78"
          stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.6"
        />
        {/* decay curves */}
        {lines.map((d, i) => (
          <path
            key={i}
            d={d}
            pathLength="1"
            fill="none"
            stroke="hsl(var(--accent))"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity={1 - i * 0.22}
            className="chart-draw"
            style={{ animationDelay: `${i * 0.18}s` }}
          />
        ))}
        {/* the cliff: where the pattern resolves */}
        <line
          x1="228" y1="2" x2="228" y2="78"
          stroke="hsl(var(--error))"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          strokeDasharray="3 3"
          opacity="0.75"
        />
      </svg>

      <span
        className="chart-fade absolute font-mono-soft text-[8px] text-error/90"
        style={{ left: "77%", top: "4px" }}
      >
        {t("landing.oracleChurnMarker")}
      </span>
      {/* terminal markers */}
      {[68, 72, 64].map((cy, i) => (
        <span
          key={i}
          className="chart-pop absolute h-[5px] w-[5px] rounded-full bg-accent"
          style={{
            left: "71.3%",
            top: `${cy}px`,
            transform: "translate(-50%, -50%)",
            animationDelay: `${0.6 + i * 0.12}s`,
          }}
        />
      ))}

      <div className="mt-1 flex items-center justify-end gap-2">
        {risk.map((r, i) => (
          <span
            key={i}
            className="font-mono-soft rounded-full border border-error/30 bg-error/10 px-1.5 py-[1px] text-[8px] text-error"
          >
            {r}%
          </span>
        ))}
      </div>
    </div>
  );
}

/** 03 · A year-old decision. The loss curve crosses the gain curve — and keeps going. */
function CompoundingLossChart() {
  const { t } = useLocalization();

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lossFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--error))" stopOpacity="0.34" />
            <stop offset="100%" stopColor="hsl(var(--error))" stopOpacity="0" />
          </linearGradient>
        </defs>

        <line x1="0" y1="78" x2="300" y2="78" stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.6" />

        {/* the ARPU gain: flat, satisfied, unaware.
            Fades rather than draws — chart-draw would override its dash pattern. */}
        <path
          d="M0,50 C80,48 180,45 300,42"
          fill="none"
          stroke="hsl(var(--secondary))"
          strokeWidth="1.3"
          vectorEffect="non-scaling-stroke"
          strokeDasharray="4 3"
          strokeOpacity="0.65"
          className="chart-fade"
        />

        {/* the compounding loss */}
        <path
          d="M0,74 C60,71 112,60 168,44 C224,28 268,16 300,10 L300,78 L0,78 Z"
          fill="url(#lossFill)"
          className="chart-fade"
        />
        <path
          d="M0,74 C60,71 112,60 168,44 C224,28 268,16 300,10"
          pathLength="1"
          fill="none"
          stroke="hsl(var(--error))"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="chart-draw"
          style={{ animationDelay: "0.15s" }}
        />
      </svg>

      {/* crossover — the moment it stopped being worth it */}
      <span
        className="chart-pop absolute h-[7px] w-[7px] rounded-full border-[1.5px] border-error bg-background"
        style={{ left: "56%", top: "44px", transform: "translate(-50%, -50%)", animationDelay: "0.8s" }}
      />
      <span
        className="chart-fade absolute font-mono-soft text-[8px] text-error/90"
        style={{ left: "56%", top: "26px", transform: "translateX(-50%)", animationDelay: "0.9s" }}
      >
        {t("landing.oracleCrossover")}
      </span>
      <span
        className="chart-fade absolute font-mono-soft text-[8px] text-secondary/70"
        style={{ left: "2px", top: "4px" }}
      >
        {t("landing.oracleDecisionPoint")}
      </span>

      {/* the curve does not flatten at the right edge — it ends where today is */}
      <div className="mt-1 flex items-center justify-end">
        <span className="font-mono-soft rounded-full border border-error/30 bg-error/10 px-1.5 py-[1px] text-[8px] text-error">
          {t("landing.oracleToday")}
        </span>
      </div>
    </div>
  );
}

/** 04 · Every candidate fix, ranked by leverage. One of them is not close. */
function LeverageQuadrantChart() {
  const { t } = useLocalization();
  // x = effort (0 left → 1 right), y = impact (0 bottom → 1 top)
  const dots = [
    { x: 0.20, y: 0.86, winner: true },
    { x: 0.62, y: 0.62, winner: false },
    { x: 0.78, y: 0.34, winner: false },
    { x: 0.36, y: 0.24, winner: false },
  ];

  return (
    <div className="w-full">
      <div className="relative h-[92px] w-full rounded-lg border border-border/50 bg-background_alt/40">
        {/* quadrant guides */}
        <span className="absolute left-1/2 top-0 bottom-0 w-px bg-border/60" />
        <span className="absolute top-1/2 left-0 right-0 h-px bg-border/60" />

        {dots.map((d, i) => (
          <span
            key={i}
            className="chart-pop absolute"
            style={{
              left: `${d.x * 100}%`,
              bottom: `${d.y * 100}%`,
              transform: "translate(-50%, 50%)",
              animationDelay: `${i * 0.12}s`,
            }}
          >
            {d.winner && (
              <span className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/50 pulse-ring" />
            )}
            <span
              className={`relative block rounded-full ${
                d.winner ? "h-3 w-3 bg-accent" : "h-2 w-2 bg-secondary/45"
              }`}
              style={
                d.winner
                  ? { boxShadow: "0 0 14px 1px hsl(var(--accent) / 0.65)" }
                  : undefined
              }
            />
          </span>
        ))}

        {/* the answer, labelled where it lives */}
        <span
          className="absolute rounded-full border border-accent/40 bg-background/85 px-2 py-[2px] font-mono-soft text-[8px] uppercase tracking-[0.14em] text-accent backdrop-blur-sm"
          style={{ left: "30%", bottom: "88%", transform: "translateY(50%)" }}
        >
          {t("landing.oracleTheOneFix")}
        </span>

        <span className="absolute bottom-1 left-1.5 font-mono-soft text-[8px] uppercase tracking-[0.14em] text-secondary/40">
          {t("landing.oracleLowEffort")}
        </span>
        <span className="absolute bottom-1 right-1.5 font-mono-soft text-[8px] uppercase tracking-[0.14em] text-secondary/40">
          {t("landing.oracleHighEffort")}
        </span>
        <span className="absolute left-1.5 top-1 font-mono-soft text-[8px] uppercase tracking-[0.14em] text-accent/70">
          ↑ {t("landing.oracleImpact")}
        </span>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   CASES 05 → 08 — the same treatment for the remaining display
   types the chat really renders: grouped bars, a histogram, an
   aggregation pivot and the product catalogue.
   ──────────────────────────────────────────────────────────── */

/** 05 · bar_chart — two series, six lines, one honest zero axis. */
function LineMarginChart() {
  // both series are percentages, so they can share a scale
  const rows = [
    { name: "Atlas", margin: 34, growth: 6 },
    { name: "Vireo", margin: 29, growth: 11 },
    { name: "Onyx", margin: 12, growth: -3 },
    { name: "Halden", margin: 41, growth: 4 },
    { name: "Pyxis", margin: -6, growth: -14 },
    { name: "Corvid", margin: 22, growth: 2 },
  ];
  const AXIS_Y = 58;
  const PER_UNIT = 1.3;
  const GROUP = 50;
  const BAR = 13;

  const geo = (v: number) => {
    const h = Math.max(Math.abs(v) * PER_UNIT, 1);
    return {
      y: v >= 0 ? AXIS_Y - h : AXIS_Y,
      height: h,
      // a bar must always grow away from the zero line, in both directions
      origin: v >= 0 ? undefined : "top center",
    };
  };

  return (
    <div className="relative w-full">
      {/* x stretches to fill the card, y stays 1:1 (82px box, 82 units), so the
          six HTML labels below land exactly under the six 50-unit groups. */}
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        {/* the zero line: the only reason a bar is allowed to go down */}
        <line
          x1="0" y1={AXIS_Y} x2="300" y2={AXIS_Y}
          stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.7"
        />
        {rows.map((r, i) => {
          const cx = i * GROUP + GROUP / 2;
          const m = geo(r.margin);
          const g = geo(r.growth);
          return (
            <g key={r.name}>
              <rect
                x={cx - BAR - 1.5} y={m.y} width={BAR} height={m.height} rx="1.5"
                fill={r.margin < 0 ? "hsl(var(--error))" : "hsl(var(--accent))"}
                className="chart-rise"
                style={{ animationDelay: `${i * 0.07}s`, transformOrigin: m.origin }}
              />
              <rect
                x={cx + 1.5} y={g.y} width={BAR} height={g.height} rx="1.5"
                fill={r.growth < 0 ? "hsl(var(--error))" : "hsl(var(--highlight))"}
                opacity="0.45"
                className="chart-rise"
                style={{ animationDelay: `${0.06 + i * 0.07}s`, transformOrigin: g.origin }}
              />
            </g>
          );
        })}
        {/* the line to shut down is marked, not mentioned */}
        <rect
          x={4 * GROUP + 9} y="79" width="32" height="1.6" rx="0.8"
          fill="hsl(var(--error))"
          className="chart-fade"
        />
      </svg>

      <div className="mt-1 grid grid-cols-6">
        {rows.map((r, i) => (
          <span
            key={r.name}
            className={`text-center font-mono-soft text-[7px] uppercase tracking-[0.06em] ${
              i === 4 ? "text-error" : "text-secondary/45"
            }`}
          >
            {r.name}
          </span>
        ))}
      </div>
    </div>
  );
}

/** 06 · histogram_chart — ten bins, and the cliff no price book ever saw. */
function PricePositionHistogram() {
  const { t } = useLocalization();
  // deals per 10% price band, and the win rate inside each band
  const counts = [7, 13, 22, 37, 52, 61, 48, 31, 17, 9];
  const winRate = [93, 89, 85, 80, 75, 71, 67, 62, 57, 49];
  const max = 61;
  const BIN = 30;
  const FLOOR = 70;
  const CLIFF = 6; // the band where winning starts to break

  const curve = winRate
    .map((w, i) => `${i === 0 ? "M" : "L"}${i * BIN + BIN / 2},${FLOOR - (w / 100) * 64}`)
    .join(" ");

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        <line
          x1="0" y1={FLOOR} x2="300" y2={FLOOR}
          stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.7"
        />
        {/* the distribution: contiguous, the way HistogramDisplay bins it */}
        {counts.map((c, i) => {
          const h = (c / max) * 48;
          return (
            <rect
              key={i}
              x={i * BIN + 1} y={FLOOR - h} width={BIN - 2} height={h}
              fill={i <= CLIFF ? "hsl(var(--accent))" : "hsl(var(--highlight))"}
              opacity={i <= CLIFF ? 0.34 : 0.15}
              className="chart-rise"
              style={{ animationDelay: `${i * 0.05}s` }}
            />
          );
        })}
        {/* win rate, overprinted */}
        <path
          d={curve}
          pathLength="1"
          fill="none"
          stroke="hsl(var(--accent))"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="chart-draw"
          style={{ animationDelay: "0.4s" }}
        />
        {/* the price band beyond which we stop buying our own story */}
        <line
          x1={(CLIFF + 0.5) * BIN} y1="4"
          x2={(CLIFF + 0.5) * BIN} y2={FLOOR}
          stroke="hsl(var(--error))" strokeWidth="1" strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke" opacity="0.8"
        />
      </svg>

      {/* The marker rides on top as HTML: a circle drawn inside a stretched
          viewBox would come out an ellipse, and text would shear. */}
      <span
        className="chart-pop absolute h-[7px] w-[7px] rounded-full border-[1.5px] border-error bg-background"
        style={{
          left: `${(((CLIFF + 0.5) * BIN) / 300) * 100}%`,
          top: `${FLOOR - (winRate[CLIFF] / 100) * 64}px`,
          transform: "translate(-50%, -50%)",
          animationDelay: "1.45s",
        }}
      />
      <span
        className="chart-fade absolute pl-1 font-mono-soft text-[8px] text-error/90"
        style={{
          left: `${(((CLIFF + 0.5) * BIN) / 300) * 100}%`,
          top: "2px",
          animationDelay: "1.6s",
        }}
      >
        {t("landing.oraclePriceCliff")}
      </span>
    </div>
  );
}

/** 07 · aggregation + DataTable — the pivot, with the product's own table chrome. */
function ConcentrationTable() {
  const { t } = useLocalization();
  const [head = [], ...rows] = parseTable(t("landing.oracle7Table"), []);

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className="w-[14px] pb-1 text-left font-mono-soft text-[7px] font-normal uppercase tracking-[0.12em] text-secondary/40">
            #
          </th>
          {head.map((h, i) => (
            <th
              key={h}
              className={`pb-1 font-mono-soft text-[7px] font-normal uppercase tracking-[0.12em] text-secondary/40 ${
                i === head.length - 1 ? "text-right" : "text-left"
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const rest = i === rows.length - 1;
          return (
            <tr
              key={row[0]}
              className={`trace-row ${i % 2 === 1 ? "bg-background_alt/70" : ""}`}
              style={{ animationDelay: `${0.1 + i * 0.1}s` }}
            >
              <td className="py-[3px] pr-1 font-mono-soft text-[8px] text-secondary/40">
                {i + 1}
              </td>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`whitespace-nowrap py-[3px] pr-1 text-[9px] leading-tight ${
                    j === row.length - 1
                      ? `text-right font-medium ${rest ? "text-error" : "text-accent"}`
                      : rest
                      ? "italic text-secondary/55"
                      : "text-primary/85"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** 08 · product display — the catalogue cards, margin flagged where it bites. */
function CatalogueStrip() {
  const { t, prefs } = useLocalization();
  const items = parseCatalogue(t("landing.oracle8Catalogue"), []);

  const money = new Intl.NumberFormat(prefs.language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

  return (
    <div className="grid w-full grid-cols-3 gap-1.5">
      {items.map((p, i) => (
        <div
          key={p.name}
          className="oracle-in flex min-w-0 flex-col gap-[3px] rounded-lg border border-secondary/10 bg-background_alt p-1.5"
          style={{ animationDelay: `${i * 0.09}s` }}
        >
          {/* the image slot ProductCard reserves — stood in for, no network here */}
          <div className="flex h-7 w-full items-center justify-center rounded-md bg-secondary/10">
            <Package className="h-3.5 w-3.5 text-secondary/45" />
          </div>
          <p className="truncate text-[8px] font-semibold leading-tight text-primary">
            {p.name}
          </p>
          <p className="truncate text-[7px] uppercase tracking-wide text-secondary/55">
            {p.brand}
          </p>
          <div className="mt-auto flex items-center justify-between gap-1">
            <span className="truncate text-[9px] font-bold text-primary">
              {money.format(p.price)}
            </span>
            <span className="flex shrink-0 text-[7px] leading-none">
              {Array.from({ length: 5 }, (_, s) => (
                <span
                  key={s}
                  className={
                    s < Math.round(p.rating)
                      ? "text-alt_color_b"
                      : "text-secondary/25"
                  }
                >
                  ★
                </span>
              ))}
            </span>
          </div>
          {/* a healthy SKU shows its tag; a loss-making one shows its margin */}
          <span
            className={`w-fit max-w-full truncate rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] ${
              p.margin < 0 ? "bg-error/10 text-error" : "bg-secondary/10 text-secondary"
            }`}
          >
            {p.margin < 0 ? `${p.margin}%` : p.tag}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   CASES 09 → 12 — the displays the first eight never reached,
   and the two ideas the chrome only used to assert.

   09 HR        · the Document display: a cited passage, quoted
                  and lit where it decides the answer, with the
                  clause it overrules struck through beside it.
   10 Support   · the ticket queue: three rows, and the one that
                  is expensive rather than frequent.
   11 Marketing · public against private: what the web was
                  allowed to contribute, and what never left.
   12 PM        · the forecast cone: where the evidence stops,
                  drawn as a wall, and the projection behind it.

   Every one fits the same 104px well as the charts above, so no
   case ever resizes the card — and the card's height is what the
   blob's beat stops are measured from.
   ──────────────────────────────────────────────────────────── */

/** 09 · document display — the answer, quoted from the file it came out of. */
function DocumentCitation() {
  const { t } = useLocalization();
  const docs = parseDocuments(t("landing.oracle9Document"), []);

  /* The marked substring is lifted out of the quote and lit, so the clause
     that decides the answer is the thing the eye lands on. The clause it
     overrules stays quoted too — struck through, but not hidden: an AI that
     only shows the line that suits it is the one nobody trusts. */
  const quoted = (d: DocumentItem) => {
    const at = d.mark ? d.text.indexOf(d.mark) : -1;
    if (at < 0) return d.text;
    return (
      <>
        {d.text.slice(0, at)}
        <span className={d.wins ? "bg-accent/20 text-primary" : undefined}>
          {d.mark}
        </span>
        {d.text.slice(at + d.mark.length)}
      </>
    );
  };

  return (
    <div className="flex w-full flex-col gap-1.5">
      {docs.map((d, i) => (
        <div
          key={d.file}
          className={`oracle-in rounded-r-lg border-l-2 px-2 py-1 ${
            d.wins
              ? "border-accent bg-accent/10"
              : "border-border/60 bg-background_alt/40"
          }`}
          style={{ animationDelay: `${i * 0.18}s` }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <FileText
                className={`h-2.5 w-2.5 shrink-0 ${
                  d.wins ? "text-accent" : "text-secondary/40"
                }`}
              />
              <span className="truncate font-mono-soft text-[8px] uppercase tracking-[0.1em] text-secondary/60">
                {d.file} · {d.page}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] uppercase tracking-[0.12em] ${
                d.wins
                  ? "bg-accent/15 text-accent"
                  : "bg-secondary/10 text-secondary/50"
              }`}
            >
              {d.verdict}
            </span>
          </div>
          <p
            className={`mt-[3px] text-[9px] leading-snug ${
              d.wins
                ? "text-primary/90"
                : "text-secondary/45 line-through decoration-secondary/30"
            }`}
          >
            «{quoted(d)}»
          </p>
        </div>
      ))}
    </div>
  );
}

/** 10 · ticket display — the queue, ranked by what it costs rather than by
    how loud it is. The top row is the answer; the other two are the proof it
    was not picked for being the most frequent. */
function TicketStack() {
  const { t } = useLocalization();
  const tickets = parseTickets(t("landing.oracle10Tickets"), []);

  return (
    <div className="flex w-full flex-col gap-1 self-start pt-1">
      {tickets.map((k, i) => {
        const top = i === 0;
        return (
          <div
            key={k.id}
            className={`oracle-in flex items-center gap-2 rounded-md border px-2 py-[5px] ${
              top
                ? "border-error/35 bg-error/10"
                : "border-border/50 bg-background_alt/40"
            }`}
            style={{ animationDelay: `${i * 0.13}s` }}
          >
            <span
              className={`shrink-0 font-mono-soft text-[8px] ${
                top ? "text-error" : "text-secondary/40"
              }`}
            >
              {k.id}
            </span>
            <span
              className={`min-w-0 flex-1 truncate text-[9px] ${
                top ? "text-primary" : "text-secondary/65"
              }`}
            >
              {k.subject}
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-[1px] font-mono-soft text-[7px] uppercase tracking-[0.1em] ${
                top
                  ? "bg-error/15 text-error"
                  : "bg-secondary/10 text-secondary/50"
              }`}
            >
              {k.sev}
            </span>
            <span
              className={`w-[40px] shrink-0 text-right font-mono-soft text-[9px] ${
                top ? "font-medium text-error" : "text-secondary/55"
              }`}
            >
              {k.cost}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 11 · public against private — the one case that leaves the building, and
    exactly what it goes out for. Four published price lists come back in; the
    cost that answers the question never goes out. The COGS is drawn INSIDE our
    own bar, so the room to move is a shape rather than a claim. */
function PublicPrivateSplit() {
  const { t, prefs } = useLocalization();
  // published list prices for the same specification, €/unit
  const published = [
    { name: "Aster", price: 1480 },
    { name: "Boreal", price: 1520 },
    { name: "Cobalt", price: 1390 },
    { name: "Dune", price: 1610 },
  ];
  const ours = { price: 1150, cogs: 940 };
  const max = 1610;

  const money = new Intl.NumberFormat(prefs.language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

  const Row = ({
    name,
    price,
    cogs,
    accent,
    delay,
  }: {
    name: string;
    price: number;
    cogs?: number;
    accent: boolean;
    delay: number;
  }) => (
    <div className="flex items-center gap-2">
      <span
        className={`w-[46px] shrink-0 truncate text-[9px] ${
          accent ? "font-medium text-primary" : "text-secondary/65"
        }`}
      >
        {name}
      </span>
      <div className="relative h-[5px] flex-1 rounded-full bg-background_alt/70">
        <span
          className="chart-bar absolute left-0 top-0 h-full rounded-full"
          style={{
            width: `${(price / max) * 100}%`,
            animationDelay: `${delay}s`,
            background: accent
              ? "linear-gradient(90deg, hsl(var(--accent) / 0.55), hsl(var(--highlight)))"
              : "linear-gradient(90deg, hsl(var(--secondary) / 0.35), hsl(var(--secondary) / 0.55))",
          }}
        />
        {/* the private cost, inside the price it has to live under */}
        {cogs !== undefined && (
          <span
            className="chart-bar absolute left-0 top-0 h-full rounded-full"
            style={{
              width: `${(cogs / max) * 100}%`,
              animationDelay: `${delay + 0.25}s`,
              background: "hsl(var(--error) / 0.75)",
            }}
          />
        )}
      </div>
      <span
        className={`w-[52px] shrink-0 truncate text-right font-mono-soft text-[9px] ${
          accent ? "font-medium text-accent" : "text-secondary/55"
        }`}
      >
        {money.format(price)}
      </span>
    </div>
  );

  const Legend = ({
    icon,
    label,
    accent,
  }: {
    icon: React.ReactNode;
    label: string;
    accent: boolean;
  }) => (
    <span
      className={`flex items-center gap-1.5 font-mono-soft text-[8px] uppercase tracking-[0.16em] ${
        accent ? "text-accent" : "text-secondary/45"
      }`}
    >
      {icon}
      {label}
    </span>
  );

  return (
    <div className="flex w-full flex-col gap-[5px] self-start pt-1">
      <Legend
        accent={false}
        icon={<Globe className="h-2.5 w-2.5" />}
        label={t("landing.oracle11Public")}
      />
      {published.map((r, i) => (
        <Row
          key={r.name}
          name={r.name}
          price={r.price}
          accent={false}
          delay={i * 0.09}
        />
      ))}
      <Legend
        accent
        icon={<Lock className="h-2.5 w-2.5" />}
        label={t("landing.oracle11Private")}
      />
      <Row
        name={t("landing.oracle11Us")}
        price={ours.price}
        cogs={ours.cogs}
        accent
        delay={0.4}
      />
    </div>
  );
}

/** 12 · the forecast cone — and the wall where the evidence stops.
    The solid line is measured history; everything to the right of the dashed
    wall is a model's opinion, drawn as a cone because pretending to more
    precision than that is the failure this case exists to show. */
function ForecastCone() {
  const { t } = useLocalization();
  const SPLIT = 188; // x, in viewBox units, where the data runs out

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="coneFill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="hsl(var(--highlight))" stopOpacity="0.22" />
            <stop offset="100%" stopColor="hsl(var(--highlight))" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        <line
          x1="0" y1="78" x2="300" y2="78"
          stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.6"
        />

        {/* the cone: every outcome the model can still defend */}
        <path
          d={`M${SPLIT},44 L300,18 L300,66 Z`}
          fill="url(#coneFill)"
          className="chart-fade"
          style={{ animationDelay: "0.75s" }}
        />
        {/* measured history */}
        <path
          d="M0,68 C42,66 84,60 124,54 C154,49 174,45 188,44"
          pathLength="1"
          fill="none"
          stroke="hsl(var(--accent))"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="chart-draw"
        />
        {/* the projection — dashed, because it is a claim and not a measurement */}
        <path
          d={`M${SPLIT},44 C226,40 262,34 300,28`}
          fill="none"
          stroke="hsl(var(--secondary))"
          strokeWidth="1.4"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
          strokeOpacity="0.75"
          className="chart-fade"
          style={{ animationDelay: "0.95s" }}
        />
        {/* the wall */}
        <line
          x1={SPLIT} y1="6" x2={SPLIT} y2="78"
          stroke="hsl(var(--error))" strokeWidth="1" strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke" opacity="0.8"
        />
      </svg>

      <span
        className="chart-fade absolute font-mono-soft text-[8px] text-error/90"
        style={{ left: "64%", top: "2px", animationDelay: "1.1s" }}
      >
        {t("landing.oracle12NoData")}
      </span>

      <div className="mt-1 flex items-center justify-end">
        <span className="font-mono-soft rounded-full border border-border/50 bg-background_alt/60 px-1.5 py-[1px] text-[8px] text-secondary/70">
          {t("landing.oracle12Projection")}
        </span>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   MARQUEE — ticker of values
   ──────────────────────────────────────────────────────────── */

function Marquee() {
  const { t } = useLocalization();

  // Try to read array from i18n; fall back to hardcoded Italian
  let items: string[];
  try {
    const raw = t("landing.marqueeItems");
    items = JSON.parse(raw) as string[];
  } catch {
    items = [
      "Local-first",
      "RBAC granulare",
      "Multi-tenant",
      "Open source core",
      "EU sovereignty",
      "On-prem · cloud privato · ibrido",
      "API REST estendibili",
      "Zero data egress",
      "Audit trail completo",
      "RAG agentico",
      "Self-hosted models",
    ];
  }
  const doubled = [...items, ...items];

  return (
    <div
      data-blob-anchor="marquee"
      className="relative z-30 overflow-hidden border-y border-border/30 bg-background/30 py-5"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-32 bg-gradient-to-r from-background to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-32 bg-gradient-to-l from-background to-transparent"
      />
      <div className="marquee">
        {doubled.map((it, i) => (
          <span
            key={i}
            className="flex shrink-0 items-center gap-3 pr-10 font-display-italic text-2xl text-primary/85"
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: "linear-gradient(135deg, hsl(var(--accent)), hsl(var(--highlight)))" }}
            />
            {it}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   MANIFESTO — large editorial type
   ──────────────────────────────────────────────────────────── */

function Manifesto() {
  const { t } = useLocalization();

  // The section itself carries NO z-index: its two blocks split around the
  // static blob stage (z-20). The eyebrow column stays in front of the
  // entity (.blob-front); the "Costruita per chi…" statement sits BEHIND it
  // (.blob-behind) — the reader dives into the entity while reading it.
  return (
    <section
      id="manifesto"
      data-blob-anchor="manifesto"
      className="relative px-6 lg:px-12 py-32"
    >
      <div className="mx-auto grid max-w-[1400px] grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-3 blob-front">
          <span className="eyebrow">— {t("landing.manifestoLabel")}</span>
          <p className="mt-4 font-mono-soft text-[11px] leading-relaxed text-secondary">
            {t("landing.manifestoDesc")}
          </p>
        </div>

        <div className="col-span-12 lg:col-span-9 blob-behind">
          <h2 className="text-balance tracking-[-0.028em] leading-[0.98] text-[clamp(2rem,5.2vw,4.4rem)]">
            {t("landing.manifestoHeading", {
              word1: t("landing.manifestoTitle1"),
              word2: t("landing.manifestoTitle2"),
            })}
          </h2>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────
   BENTO — asymmetric platform grid
   ──────────────────────────────────────────────────────────── */

function Bento() {
  const { t } = useLocalization();

  // z-50: DEFINITIVELY above the static blob stage (z-20) — at every scroll
  // position, in every beat, the entity slides UNDER these cards instead of
  // half-covering them.
  return (
    <section
      id="platform"
      data-blob-anchor="platform"
      className="relative z-50 px-6 lg:px-12 py-24"
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-12 flex flex-col items-start gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <span className="eyebrow">— {t("landing.platformLabel")}</span>
            <h2 className="font-display-italic text-5xl md:text-6xl tracking-tight text-primary">
              {t("landing.platformTitle")}
            </h2>
          </div>
          <p className="max-w-md text-secondary text-sm leading-relaxed">
            {t("landing.platformDesc")}
          </p>
        </div>

        <div className="grid grid-cols-12 grid-rows-[auto] gap-3">
          <BentoTile
            className="col-span-12 lg:col-span-7 lg:row-span-2 min-h-[360px]"
            num="01"
            icon={<Lock className="h-5 w-5" />}
            title={t("landing.bento01Title")}
            body={t("landing.bento01Desc")}
            featured
            stat={t("landing.bento01Stat")}
            statLabel={t("landing.bento01StatLabel")}
            badge1={t("landing.bento01Badge1")}
            badge2={t("landing.bento01Badge2")}
          />
          <BentoTile
            className="col-span-12 md:col-span-6 lg:col-span-5"
            num="02"
            icon={<Brain className="h-5 w-5" />}
            title={t("landing.bento02Title")}
            body={t("landing.bento02Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-6 lg:col-span-5"
            num="03"
            icon={<Shield className="h-5 w-5" />}
            title={t("landing.bento03Title")}
            body={t("landing.bento03Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="04"
            icon={<Cpu className="h-5 w-5" />}
            title={t("landing.bento04Title")}
            body={t("landing.bento04Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="05"
            icon={<Database className="h-5 w-5" />}
            title={t("landing.bento05Title")}
            body={t("landing.bento05Desc")}
          />
          <BentoTile
            className="col-span-12 md:col-span-4"
            num="06"
            icon={<Plug className="h-5 w-5" />}
            title={t("landing.bento06Title")}
            body={t("landing.bento06Desc")}
          />
        </div>
      </div>
    </section>
  );
}

function BentoTile({
  className = "",
  num,
  icon,
  title,
  body,
  featured = false,
  stat,
  statLabel,
  badge1,
  badge2,
}: {
  className?: string;
  num: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  featured?: boolean;
  stat?: string;
  statLabel?: string;
  badge1?: string;
  badge2?: string;
}) {
  return (
    <article
      className={`group/tile surface-glass relative flex flex-col gap-4 overflow-hidden rounded-2xl p-7 transition-all duration-500 hover:border-accent/40 ${className}`}
    >
      {/* Hover enviria wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-500 group-hover/tile:opacity-100"
        style={{ background: "linear-gradient(135deg, hsl(var(--accent) / 0.15), hsl(var(--highlight) / 0.10))" }}
      />

      <div className="relative flex items-center justify-between">
        <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-secondary/70">
          / {num}
        </span>
        <ArrowUpRight className="h-4 w-4 text-secondary/60 transition-all duration-300 group-hover/tile:-translate-y-0.5 group-hover/tile:translate-x-0.5 group-hover/tile:text-accent" />
      </div>

      <div
        className="relative grid h-10 w-10 place-items-center rounded-lg text-primary"
        style={{
          background: featured
            ? "linear-gradient(135deg, hsl(var(--accent) / 0.20), hsl(var(--highlight) / 0.15))"
            : "hsl(var(--accent) / 0.10)",
          boxShadow: "inset 0 0 0 1px hsl(var(--accent) / 0.25)",
        }}
      >
        <span className="text-accent">{icon}</span>
      </div>

      <h3
        className={`relative tracking-tight text-primary ${
          featured
            ? "font-display-italic text-4xl md:text-5xl"
            : "text-xl font-medium"
        }`}
      >
        {title}
      </h3>

      <p
        className={`relative text-secondary leading-relaxed ${
          featured ? "text-base max-w-md" : "text-sm"
        }`}
      >
        {body}
      </p>

      {featured && stat && (
        <div className="relative mt-auto flex items-end justify-between pt-6">
          <div className="flex items-baseline gap-3">
            <span className="font-display-italic text-enviria text-6xl leading-none">
              {stat}
            </span>
            <span className="text-xs uppercase tracking-[0.2em] text-secondary">
              {statLabel}
            </span>
          </div>
          <div className="flex flex-col items-end gap-1 font-mono-soft text-[10px] text-secondary/70">
            <span>{badge1}</span>
            <span>{badge2}</span>
          </div>
        </div>
      )}
    </article>
  );
}

/* ────────────────────────────────────────────────────────────
   USE CASES — editorial spread with massive numbers
   ──────────────────────────────────────────────────────────── */

function UseCases() {
  const { t } = useLocalization();

  const cases = [
    {
      n: "01",
      tag: t("landing.useCase01Tag"),
      title: t("landing.useCase01Title"),
      body: t("landing.useCase01Desc"),
    },
    {
      n: "02",
      tag: t("landing.useCase02Tag"),
      title: t("landing.useCase02Title"),
      body: t("landing.useCase02Desc"),
    },
    {
      n: "03",
      tag: t("landing.useCase03Tag"),
      title: t("landing.useCase03Title"),
      body: t("landing.useCase03Desc"),
    },
    {
      n: "04",
      tag: t("landing.useCase04Tag"),
      title: t("landing.useCase04Title"),
      body: t("landing.useCase04Desc"),
    },
  ];

  // The section itself carries NO z-index: its blocks split around the static
  // blob stage (z-20). The heading block ("— Casi d'uso · 03 / Perfetto per
  // team…") stands IN FRONT of the entity (.blob-front); the case rows sit
  // BEHIND it (.blob-behind) so the blob glides between heading and rows.
  return (
    <section
      id="use-cases"
      data-blob-anchor="use-cases"
      className="relative px-6 lg:px-12 py-32"
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="blob-front mb-20 grid grid-cols-12 gap-8">
          <div className="col-span-12 lg:col-span-3">
            <span className="eyebrow">— {t("landing.useCasesLabel")}</span>
          </div>
          <div className="col-span-12 lg:col-span-9">
            <h2 className="text-balance tracking-[-0.025em] leading-[0.98] text-[clamp(2rem,5vw,4.2rem)]">
              <span className="font-display-italic text-enviria">
                {t("landing.useCasesHeading").split(" ").slice(0, 1).join(" ")}
              </span>{" "}
              {t("landing.useCasesHeading").split(" ").slice(1).join(" ")}
            </h2>
          </div>
        </div>

        <div className="blob-behind divide-y divide-border/40 border-y border-border/40">
          {cases.map((c) => (
            <a
              key={c.n}
              href="#cta"
              className="group/row relative grid grid-cols-12 items-center gap-6 px-2 py-10 transition-colors hover:bg-foreground_alt/20"
            >
              {/* Hover bar */}
              <span
                aria-hidden
                className="absolute left-0 top-0 h-full w-0 bg-accent transition-all duration-500 group-hover/row:w-[2px]"
              />
              <span className="col-span-3 md:col-span-2 font-display-italic text-enviria text-6xl md:text-7xl leading-none tracking-tight">
                {c.n}
              </span>
              <div className="col-span-9 md:col-span-5 flex flex-col gap-1">
                <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-accent">
                  {c.tag}
                </span>
                <h3 className="font-display-italic text-3xl md:text-4xl tracking-tight text-primary">
                  {c.title}
                </h3>
              </div>
              <p className="col-span-12 md:col-span-4 text-sm leading-relaxed text-secondary">
                {c.body}
              </p>
              <span className="col-span-12 md:col-span-1 flex justify-end">
                <ArrowUpRight className="h-5 w-5 text-secondary/60 transition-all duration-500 group-hover/row:-translate-y-0.5 group-hover/row:translate-x-0.5 group-hover/row:text-accent" />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────
   CTA
   ──────────────────────────────────────────────────────────── */

function Cta({ onLogin, brandName }: { onLogin: () => void; brandName: string }) {
  const { t } = useLocalization();

  const stats = [
    { k: t("landing.statPrivacy"), v: "100%", note: t("landing.statPrivacyNote") },
    { k: t("landing.statScale"), v: "∞", note: t("landing.statScaleNote") },
    { k: t("landing.statAudit"), v: "Full", note: t("landing.statAuditNote") },
    { k: t("landing.statEgress"), v: "0", note: t("landing.statEgressNote") },
  ];

  // z-50: DEFINITIVELY above the static blob stage (z-20), same as platform —
  // while the blob hands the case-studies section over to the CTA it slides
  // UNDER this card instead of half-covering it.
  return (
    <section
      id="cta"
      data-blob-anchor="cta"
      className="relative z-50 px-6 lg:px-12 py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="relative overflow-hidden rounded-3xl border border-accent/30">
          {/* Background — flat wash only; the entity itself settles behind this card */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, hsl(var(--background_alt) / 0.88), hsl(var(--background) / 0.88))",
            }}
          />

          <div className="relative grid grid-cols-12 gap-6 px-8 py-20 md:px-16 md:py-24">
            <div className="col-span-12 md:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-background/60 px-3 py-1.5 backdrop-blur-md">
                <Sparkles className="h-3 w-3 text-accent" />
                <span className="font-mono-soft text-[10px] uppercase tracking-[0.24em] text-accent">
                  {t("landing.ctaLabel")}
                </span>
              </div>
              <h2 className="mt-6 tracking-[-0.025em] leading-[0.98] text-[clamp(2.2rem,5vw,4.4rem)]">
                {t("landing.ctaTitle")}{" "}
                <span className="font-display-italic text-enviria">
                  {t("landing.ctaTitleHighlight")}
                </span>
              </h2>
              <p className="mt-5 max-w-lg text-secondary">
                {t("landing.ctaDesc")}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button
                  variant="accept"
                  size="lg"
                  className="h-11 px-6 text-[15px] shadow-[0_8px_24px_-12px_hsl(76_88%_64%/0.55)] hover:shadow-[0_10px_30px_-10px_hsl(76_88%_64%/0.7)]"
                  onClick={onLogin}
                >
                  {t("landing.startTrial")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 px-6 text-[15px]"
                  onClick={() =>
                    window.open(
                      contactLink(
                        `Hi, I want to learn about whitelabel options for ${brandName}`
                      ),
                      "_blank"
                    )
                  }
                >
                  {t("landing.exploreWhitelabel")}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="col-span-12 md:col-span-5">
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                {stats.map((s, i) => (
                  <div
                    key={i}
                    className="surface-glass relative flex flex-col gap-2 rounded-xl p-5"
                  >
                    <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary">
                      {s.k}
                    </span>
                    <span className="font-display-italic text-enviria text-4xl leading-none">
                      {s.v}
                    </span>
                    <span className="text-[11px] text-secondary/80">
                      {s.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────
   FOOTER
   ──────────────────────────────────────────────────────────── */

function Footer({
  brandName,
  logoUrl,
}: {
  brandName: string;
  logoUrl: string;
}) {
  const { t } = useLocalization();

  return (
    <footer
      data-blob-anchor="footer"
      className="relative z-30 mt-auto border-t border-border/30 bg-background/55 px-6 lg:px-12 py-12 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <Mark logoUrl={logoUrl} brandName={brandName} />
          <div className="flex flex-col leading-none">
            <span className="font-display-italic text-xl text-primary">
              {brandName}
            </span>
            <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary/70 mt-1">
              {t("landing.copyright")}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-border/40 bg-background_alt/60 px-4 py-2 backdrop-blur-md">
          <Server className="h-3.5 w-3.5 text-secondary" />
          <span className="font-mono-soft text-[10px] uppercase tracking-[0.22em] text-secondary">
            {t("landing.builtInItaly")}
          </span>
        </div>
        <div className="flex gap-7 font-mono-soft text-[11px] uppercase tracking-[0.18em] text-secondary">
          <a href="#" className="hover:text-primary transition-colors">
            {t("landing.privacy")}
          </a>
          <a href="#" className="hover:text-primary transition-colors">
            {t("landing.terms")}
          </a>
          <a
            href={contactLink(`Hi, I have a question about ${brandName}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary transition-colors"
          >
            {t("landing.contact")}
          </a>
        </div>
      </div>
    </footer>
  );
}
