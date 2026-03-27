"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { GitBranch } from "lucide-react";

/* ────────────────────────────────────────────────────────────
   AGENT TRACE — the decision tree, rendered as provenance
   ──────────────────────────────────────────────────────────── */

export function AgentTrace({ steps }: { steps: string[] }) {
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
