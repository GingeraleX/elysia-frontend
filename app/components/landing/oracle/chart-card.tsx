"use client";

import type { ReactNode } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";

/* ────────────────────────────────────────────────────────────
   CHART CARD — the chrome the product itself renders in chat.
   Anatomy lifted straight off BarDisplay / HistogramDisplay /
   AggregationDisplay (see app/components/chat/displays/chart-table):
   title, description, a dot-prefixed chip per aggregate, a
   separator, the plot, then the axis note. Every case uses it, so
   twelve different visualisations read as one system.
   ──────────────────────────────────────────────────────────── */

export function ChartCard({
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
  children: ReactNode;
}) {
  const { t } = useLocalization();

  return (
    <div className="rounded-xl border border-border/50 bg-background/55 p-3">
      {/* what was measured, and what it amounts to */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] leading-tight text-primary">{title}</p>
          <p className="mt-[3px] text-[9px] leading-snug text-secondary/75">{desc}</p>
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
