"use client";

import { useLocalization } from "@/contexts/localization-context";
import { at } from "@/lib/narrow";
import { PRICE_HISTOGRAM_COUNTS, PRICE_HISTOGRAM_WIN_RATE } from "./datasets";

/** 06 · histogram_chart — ten bins, and the cliff no price book ever saw. */
export function PricePositionHistogram() {
  const { t } = useLocalization();
  // deals per 10% price band, and the win rate inside each band
  const max = Math.max(...PRICE_HISTOGRAM_COUNTS);
  const BIN = 30;
  const FLOOR = 70;
  const CLIFF = 6; // the band where winning starts to break

  const curve = PRICE_HISTOGRAM_WIN_RATE.map(
    (w, i) => `${i === 0 ? "M" : "L"}${i * BIN + BIN / 2},${FLOOR - (w / 100) * 64}`,
  ).join(" ");

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        <line
          x1="0"
          y1={FLOOR}
          x2="300"
          y2={FLOOR}
          stroke="hsl(var(--border))"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          opacity="0.7"
        />
        {/* the distribution: contiguous, the way HistogramDisplay bins it */}
        {PRICE_HISTOGRAM_COUNTS.map((c, i) => {
          const h = (c / max) * 48;
          return (
            <rect
              key={i}
              x={i * BIN + 1}
              y={FLOOR - h}
              width={BIN - 2}
              height={h}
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
          x1={(CLIFF + 0.5) * BIN}
          y1="4"
          x2={(CLIFF + 0.5) * BIN}
          y2={FLOOR}
          stroke="hsl(var(--error))"
          strokeWidth="1"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
          opacity="0.8"
        />
      </svg>

      {/* The marker rides on top as HTML: a circle drawn inside a stretched
          viewBox would come out an ellipse, and text would shear. */}
      <span
        className="chart-pop absolute h-[7px] w-[7px] rounded-full border-[1.5px] border-error bg-background"
        style={{
          left: `${(((CLIFF + 0.5) * BIN) / 300) * 100}%`,
          top: `${FLOOR - (at(PRICE_HISTOGRAM_WIN_RATE, CLIFF, "cliff win rate") / 100) * 64}px`,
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
