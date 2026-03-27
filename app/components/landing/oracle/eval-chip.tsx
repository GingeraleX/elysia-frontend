"use client";

import { useEffect, useState } from "react";
import { useLocalization } from "@/app/components/contexts/localization-context";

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

export function EvalChip({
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
