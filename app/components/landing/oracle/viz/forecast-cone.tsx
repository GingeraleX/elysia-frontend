"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { FORECAST_SPLIT } from "./datasets";

/** 12 · the forecast cone — and the wall where the evidence stops.
    The solid line is measured history; everything to the right of the dashed
    wall is a model's opinion, drawn as a cone because pretending to more
    precision than that is the failure this case exists to show. */
export function ForecastCone() {
  const { t } = useLocalization();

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
          x1="0"
          y1="78"
          x2="300"
          y2="78"
          stroke="hsl(var(--border))"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          opacity="0.6"
        />

        {/* the cone: every outcome the model can still defend */}
        <path
          d={`M${FORECAST_SPLIT},44 L300,18 L300,66 Z`}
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
          d={`M${FORECAST_SPLIT},44 C226,40 262,34 300,28`}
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
          x1={FORECAST_SPLIT}
          y1="6"
          x2={FORECAST_SPLIT}
          y2="78"
          stroke="hsl(var(--error))"
          strokeWidth="1"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
          opacity="0.8"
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
