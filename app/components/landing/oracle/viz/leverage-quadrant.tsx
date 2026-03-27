"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";

/** 04 · Every candidate fix, ranked by leverage. One of them is not close. */
export function LeverageQuadrantChart() {
  const { t } = useLocalization();
  // x = effort (0 left → 1 right), y = impact (0 bottom → 1 top)
  const dots = [
    { x: 0.2, y: 0.86, winner: true },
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
              style={d.winner ? { boxShadow: "0 0 14px 1px hsl(var(--accent) / 0.65)" } : undefined}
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
