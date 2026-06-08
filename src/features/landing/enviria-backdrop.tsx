"use client";

/* ────────────────────────────────────────────────────────────
   Backdrop — atmosphere only. No orbs: the 3D entity is the
   single blob in the scene, so it reads unambiguously.
   ──────────────────────────────────────────────────────────── */

export function EnviriaBackdrop() {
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
          maskImage: "radial-gradient(ellipse 75% 65% at 50% 30%, black 40%, transparent 85%)",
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
