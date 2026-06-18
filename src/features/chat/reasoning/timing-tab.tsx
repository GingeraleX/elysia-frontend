"use client";

import type { TraceStep } from "@enviria/contracts";
import { useLocalization } from "@/contexts/localization-context";
import type { ChatTurn } from "@/lib/chat-turns";
import { formatDuration } from "@/lib/duration";
import {
  explainedRerankOutcome,
  RERANK_OUTCOME_LABELS,
  STEP_LABELS,
  stepOf,
  visibleSteps,
} from "@/lib/trace-explainer";

/**
 * Where the turn's time went, and what its prompt was made of.
 *
 * The owner's page. The trace is a list of steps, and the question an operator
 * asks of that list is "which part was slow" — so the steps are drawn as a
 * waterfall: each bar is the step's duration against the slowest step of the
 * turn, which makes the expensive one obvious without reading four numbers.
 *
 * The turn's own number and total are the panel header's, not this page's:
 * they were printed by both once, and one turn was announced twice on one
 * screen. Nothing here is computed by the reader either — every duration and
 * size comes from the trace the backend persisted.
 */

/**
 * The label of each section of the prompt.
 *
 * The backend names the sections; the reader needs them in their own language.
 * A section this build does not know keeps its own name rather than being
 * dropped — it is still a real part of the prompt.
 */
const SECTION_LABELS: Record<string, string> = {
  instruction: "chat.reasoningSectionInstruction",
  identity: "chat.reasoningSectionIdentity",
  agent: "chat.reasoningSectionAgent",
  language: "chat.reasoningSectionLanguage",
  context: "chat.reasoningSectionContext",
  summary: "chat.reasoningSectionSummary",
  extra: "chat.reasoningSectionExtra",
};

/**
 * One step, as a row of the waterfall.
 *
 * The bar is a share of the slowest step, not of the total: the total is in the
 * header, and a bar measured against it would make a turn of four quick steps
 * look like four slivers.
 */
function TimingRow({ step, slowest }: { step: TraceStep; slowest: number }) {
  const { t } = useLocalization();
  const duration = step.duration_ms ?? 0;
  const share = slowest > 0 ? Math.round((duration / slowest) * 100) : 0;
  const outcome = explainedRerankOutcome(step);

  return (
    <li className="grid grid-cols-[minmax(0,6.5rem)_1fr_auto] items-center gap-3 py-1.5">
      <span className="truncate text-[11.5px] text-secondary/70">{t(STEP_LABELS[step.kind])}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <span
          className="block h-full rounded-full bg-accent/70"
          style={{ width: `${Math.max(share, 1)}%` }}
        />
      </span>
      <span className="tabular-nums text-[11px] text-secondary/60">{formatDuration(duration)}</span>
      {(step.tool || step.model || step.provider || step.preset) && (
        <span className="col-span-3 truncate text-[10.5px] text-secondary/45">
          {[step.tool, step.model, step.provider, step.preset].filter(Boolean).join(" · ")}
        </span>
      )}
      {outcome && (
        <span className="col-span-3 truncate text-[10.5px] text-highlight/70">
          {t(RERANK_OUTCOME_LABELS[outcome])}
        </span>
      )}
      {step.note && (
        <span className="col-span-3 truncate text-[10.5px] text-highlight/70">{step.note}</span>
      )}
    </li>
  );
}

interface TimingTabProps {
  /** The turn being measured. */
  turn: ChatTurn | null;
}

const TimingTab = ({ turn }: TimingTabProps) => {
  const { t } = useLocalization();

  if (!turn) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTurn")}
      </p>
    );
  }

  const trace = turn.trace;
  if (!trace) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTrace")}
      </p>
    );
  }

  // The same filter the reader's pages use. The inspector had its own, which
  // drew a row for naming the conversation that the reasoning column left out
  // — two accounts of one turn. Naming is a model call, so its verbatim bodies
  // are on the Prompts page; the waterfall is the answer's own steps.
  const steps = visibleSteps(trace.steps);
  const slowest = Math.max(0, ...steps.map((step) => step.duration_ms ?? 0));
  const answer = stepOf(trace, "answer");
  const anatomy = answer?.prompt_sections ?? [];
  const anatomyTotal = anatomy.reduce((sum, section) => sum + section.chars, 0);

  return (
    <div className="flex flex-col gap-4 p-4">
      {(answer?.prompt_chars !== undefined || answer?.response_chars !== undefined) && (
        <div className="flex flex-wrap gap-3 text-[11.5px] text-secondary/60">
          {answer?.prompt_chars !== undefined && (
            <span className="tabular-nums">
              {t("chat.reasoningPromptChars")}: {answer.prompt_chars}
            </span>
          )}
          {answer?.response_chars !== undefined && (
            <span className="tabular-nums">
              {t("chat.reasoningResponseChars")}: {answer.response_chars}
            </span>
          )}
        </div>
      )}

      <ul className="flex flex-col divide-y divide-foreground/5">
        {steps.map((step, index) => (
          <TimingRow key={`${step.kind}-${index}`} step={step} slowest={slowest} />
        ))}
      </ul>

      {anatomy.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-[11px] font-medium uppercase tracking-wide text-secondary/60">
            {t("chat.reasoningAnatomy")}
          </h4>
          <ul className="flex flex-col gap-1">
            {anatomy.map((section) => {
              const share = anatomyTotal > 0 ? Math.round((section.chars / anatomyTotal) * 100) : 0;
              return (
                <li
                  key={section.name}
                  className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3"
                >
                  <span className="truncate text-[11.5px] text-secondary/70">
                    {t(SECTION_LABELS[section.name] ?? section.name)}
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                    <span
                      className="block h-full rounded-full bg-secondary/40"
                      style={{ width: `${Math.max(share, 1)}%` }}
                    />
                  </span>
                  <span className="tabular-nums text-[11px] text-secondary/60">
                    {section.chars}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default TimingTab;
