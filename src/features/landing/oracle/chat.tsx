"use client";

import { useEffect, useState } from "react";
import { useLocalization } from "@/contexts/localization-context";
import { FileText, Globe, Lock } from "lucide-react";
import { AgentTrace } from "./agent-trace";
import { nextOracleIdx, ORACLE_COUNT, ORACLE_SCOPES, ORACLE_UNVERIFIED } from "./case-bank";
import { ChartCard } from "./chart-card";
import { parseList } from "./copy";
import { EvalChip } from "./eval-chip";
import { atLeast, type OraclePhase } from "./phases";
import { QUESTION_CPS, typedSegments } from "./typed";
import { TypedText, useTyped } from "./typed-text";
import { OracleViz } from "./viz";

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

/** The hero mockup. Its header wears the tenant's identity, so that comes in as props. */
export function OracleChat({ brandName, logoUrl }: { brandName: string; logoUrl: string }) {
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
  // A segment the counter has not reached yet is empty, not missing.
  const [aLead = "", aHighlight = "", aTail = ""] = typedSegments(answer.count, answerParts);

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
                  placeholder ? answerBody(...answerParts) : answerBody(aLead, aHighlight, aTail)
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
    const after = (next: OraclePhase, ms: number) => window.setTimeout(() => setPhase(next), ms);
    let timer = 0;

    // never move on from a beat that is still being written
    const ready = (phase !== "question" || question.done) && (phase !== "answer" || answer.done);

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
          {/* Tenant-supplied brand logo (dynamic remote/data URL) — cannot use next/image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" aria-hidden className="h-3.5 w-3.5 shrink-0 object-contain" />
          <span className="shrink-0 font-display-italic text-[15px] text-primary">{brandName}</span>
          <span className="shrink-0 rounded-full border border-accent/35 bg-accent/10 px-2 py-[1px] font-mono-soft text-[8px] uppercase tracking-[0.18em] text-accent">
            {t(`landing.oracle${n}Role`)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {scope !== "private" && (
            <Globe
              className={`h-2.5 w-2.5 ${scope === "hybrid" ? "text-secondary/55" : "text-accent"}`}
            />
          )}
          <Lock
            className={`h-2.5 w-2.5 ${scope === "hybrid" ? "text-accent" : "text-secondary/55"}`}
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
