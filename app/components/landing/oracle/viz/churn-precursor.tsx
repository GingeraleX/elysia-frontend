"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { CHURN_CURVES, CHURN_RISK, CHURN_TERMINALS } from "./datasets";

/** 02 · Three accounts decaying on the same curve, toward the same cliff. */
export function ChurnPrecursorChart() {
  const { t } = useLocalization();

  return (
    <div className="relative w-full">
      {/* The card is far wider than the 300-unit plot, so the geometry is
          allowed to stretch on x while strokes stay hairline. Labels ride on
          top as HTML: the box is exactly 82px tall for an 82-unit viewBox, so
          one user unit is one CSS pixel vertically and the mapping is exact. */}
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        {/* baseline */}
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
        {/* decay curves */}
        {CHURN_CURVES.map((d, i) => (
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
          x1="228"
          y1="2"
          x2="228"
          y2="78"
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
      {CHURN_TERMINALS.map((cy, i) => (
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
        {CHURN_RISK.map((r, i) => (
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
