"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";

/** 03 · A year-old decision. The loss curve crosses the gain curve — and keeps going. */
export function CompoundingLossChart() {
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

        <line
          x1="0"
          y1="78"
          x2="300"
          y2="78"
          stroke="hsl(var(--border))"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          opacity="0.6"
        />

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
        style={{
          left: "56%",
          top: "44px",
          transform: "translate(-50%, -50%)",
          animationDelay: "0.8s",
        }}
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
