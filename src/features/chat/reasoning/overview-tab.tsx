"use client";

import { Database, Globe, HelpCircle, MessagesSquare, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocalization } from "@/contexts/localization-context";
import type { ChatTurn } from "@/lib/chat-turns";
import { explainTurn } from "@/lib/trace-explainer";
import { explainTool, type AnswerSource, type ToolExplanation } from "@/lib/tool-explainer";
import type { ReasoningTextPayload } from "@/domain/chat";
import { cn } from "@/lib/utils";
import ReasoningEntry from "../reasoning-entry";

/**
 * What the turn did, in one sentence a reader can act on.
 *
 * This is the first page of the panel after the flow, and the only one written
 * for somebody who does not know what a router is. It used to print `Tool:`
 * followed by `retrieve_structured` in an 11px monospace chip, which tells a
 * reader nothing at all. Now it names the tool the way a person would and says
 * what it did — "Looked through your own documents to answer this" — for every
 * tool the router can pick, in every language the application speaks.
 *
 * The icon and its colour come from where the answer was taken from, and from
 * nothing else. They deliberately carry no words: the sentence already says
 * where the tool looked, so a badge repeating it would be the duplication this
 * panel was merged to remove.
 *
 * Nothing is invented. A trace without a reason shows no reason, and a turn
 * that has not finished shows the lines the backend is streaming rather than a
 * guess at what it will conclude.
 */

/** How each source of an answer is drawn. A total map over the vocabulary. */
const SOURCE_STYLES: Record<AnswerSource, { icon: LucideIcon; tone: string }> = {
  "own-data": { icon: Database, tone: "border-accent/30 bg-accent/10 text-accent" },
  web: { icon: Globe, tone: "border-highlight/30 bg-highlight/10 text-highlight" },
  conversation: {
    icon: MessagesSquare,
    tone: "border-secondary/30 bg-secondary/10 text-secondary",
  },
  model: { icon: Sparkles, tone: "border-alt_color_a/30 bg-alt_color_a/10 text-alt_color_a" },
  unknown: { icon: HelpCircle, tone: "border-border/60 bg-foreground/5 text-secondary" },
};

/** One thing worth flagging about the turn, in the reader's words. */
function Chip({ tone, children }: { tone: "neutral" | "warn" | "note"; children: string }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[11px]",
        tone === "warn" && "border-highlight/30 bg-highlight/10 text-highlight/90",
        tone === "note" && "border-accent/30 bg-accent/10 text-accent/90",
        tone === "neutral" && "border-border/60 bg-foreground/5 text-secondary/80 tabular-nums",
      )}
    >
      {children}
    </span>
  );
}

interface OverviewTabProps {
  /** The turn being explained. */
  turn: ChatTurn | null;
}

const OverviewTab = ({ turn }: OverviewTabProps) => {
  const { t } = useLocalization();

  if (!turn) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTurn")}
      </p>
    );
  }

  const explained = explainTurn(turn.trace);
  if (!explained) {
    // Still running. The backend's own lines are the explanation until the
    // turn persists one, and they are already in the reader's language.
    const lines = turn.entries.filter((entry) => entry.entryType === "reasoning");
    return (
      <div className="flex flex-col gap-2 p-4">
        <p className="text-[12.5px] text-secondary/70">{t("chat.reasoningNoTrace")}</p>
        {lines.map((entry) => (
          <ReasoningEntry
            key={`${entry.queryId}-${entry.messageId}`}
            payload={entry.message.payload as ReasoningTextPayload}
          />
        ))}
      </div>
    );
  }

  // Every tool the turn ran. A turn that routed ran one; a fan-out ran several
  // at once, and it is named by all of them rather than by one of them.
  const tools = explained.tools.map((id) => explainTool(id));
  const tool = tools[0] ?? null;
  const style = SOURCE_STYLES[tool?.source ?? "unknown"];
  const Icon = style.icon;
  const ruleTool = explained.ruleFired ? explainTool(explained.ruleFired.tool) : null;

  // The name of a tool, or its identifier when this reader has no words for
  // it: a tool nobody can name is still worth reporting, and hiding which one
  // it was would help nobody.
  const nameOf = (explainedTool: ToolExplanation): string =>
    explainedTool.labelKey ? t(explainedTool.labelKey) : explainedTool.id;

  // Only what is out of the ordinary. An answer that came from the web is
  // already the sentence above; a fallback, a broken tool or a walk the budget
  // cut short is not, and each of those is said once, here.
  const chips: { key: string; tone: "neutral" | "warn" | "note"; text: string }[] = [];
  if (explained.fallback)
    chips.push({ key: "fallback", tone: "warn", text: t("chat.traceFallback") });
  if (explained.webFailed) chips.push({ key: "web", tone: "warn", text: t("chat.traceWebFailed") });
  if (explained.budgetHit === true)
    chips.push({ key: "budget", tone: "warn", text: t("chat.traceBudgetHit") });
  if (explained.toolFailures)
    chips.push({ key: "failed", tone: "warn", text: t("chat.traceToolFailed") });
  if (explained.hops !== undefined)
    chips.push({
      key: "hops",
      tone: "neutral",
      // A step is what a reader calls it; a hop is what the router calls it, and
      // the wire field keeps that name without the reader having to learn it.
      // The count goes inside the sentence because a language that puts the
      // number after the noun has to be able to say so.
      text: t(explained.hops === 1 ? "chat.traceHops_one" : "chat.traceHops_other", {
        n: explained.hops,
      }),
    });
  if (ruleTool)
    chips.push({
      key: "rule",
      tone: "note",
      text: `${t("chat.traceRuleFired")} ${ruleTool.labelKey ? t(ruleTool.labelKey) : ruleTool.id}`,
    });
  if (explained.rerunOf) chips.push({ key: "rerun", tone: "note", text: t("chat.traceRerun") });

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl border", style.tone)}
        >
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          {/* The name is the tool's own when this build has one, and the
              identifier when it has not: a tool nobody can name is still worth
              reporting, and hiding which one it was would help nobody. */}
          <h3 className="text-[15px] font-semibold leading-snug text-primary">
            {tools.length > 0 ? tools.map(nameOf).join(" + ") : t("chat.reasoning")}
          </h3>
          {tools.length > 0 ? (
            tools.map((explainedTool) => (
              <p
                key={explainedTool.id}
                className="mt-1 text-[13.5px] leading-relaxed text-primary/85"
              >
                {t(explainedTool.plainKey)}
              </p>
            ))
          ) : (
            <p className="mt-1 text-[13.5px] leading-relaxed text-primary/85">
              {t("chat.toolUnknownPlain")}
            </p>
          )}
        </div>
      </div>

      {explained.reason && (
        <div className="rounded-lg border border-border/50 bg-background_alt/25 p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-secondary/60">
            {t("chat.traceWhy")}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-primary/90">{explained.reason}</p>
        </div>
      )}

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <Chip key={chip.key} tone={chip.tone}>
              {chip.text}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
};

export default OverviewTab;
