"use client";

import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { useLocalization } from "@/contexts/localization-context";
import type { ConversationTurns } from "@/lib/chat-turns";
import { selectedTurn } from "@/lib/chat-turns";
import { formatDuration } from "@/lib/duration";
import type { FlowTurn } from "@/lib/flow-graph";
import type { NodeData } from "@/lib/flow-nodes";
import {
  DEFAULT_REASONING_TAB,
  resolveReasoningTab,
  visibleReasoningTabs,
  type ReasoningTab,
} from "@/lib/reasoning-tabs";
import { cn } from "@/lib/utils";
import EvidenceTab from "./evidence-tab";
import FlowTab, { type NodeSelection } from "./flow-tab";
import OverviewTab from "./overview-tab";
import PromptsTab from "./prompts-tab";
import TabStrip, { REASONING_BODY_ID } from "./tab-strip";
import TimingTab from "./timing-tab";
import TurnRail from "./turn-rail";

/**
 * One turn of a conversation, explained on five pages.
 *
 * This is the reasoning view and the inspector merged. They were two views of
 * the same turn, reached from two buttons, and between them they said several
 * things twice — the sources, the steps and their durations, the turn's own
 * number, and the raw audit, which two components fetched independently. One
 * panel now, with one page per question:
 *
 *   Flow      what the walk did, as the graph the tenant authored
 *   Overview  what it did, in one sentence anybody can read
 *   Evidence  what it rested on
 *   Timing    where the time went, and what the prompt was made of
 *   Prompts   the verbatim wire traffic
 *
 * The last two are the owner's alone. That gate is the inspector's, unchanged:
 * merging the panels moved where the material is read, not who may read it.
 *
 * A turn is the unit of work, so the panel shows one at a time and the rail
 * chooses which. Choosing a block on the flow chooses that turn on every other
 * page, and choosing a turn in the rail points the canvas at it — one choice,
 * read by all five pages, rather than one selection per view.
 */

interface ReasoningPanelProps {
  /** Everything the panel reads out of the conversation. */
  conversation: ConversationTurns;
  /** The turns the flow page draws: those that routed. */
  flowTurns: FlowTurn[];
  /** Whether the reader may open the technical pages. */
  isOwner: boolean;
}

const ReasoningPanel = ({ conversation, flowTurns, isOwner }: ReasoningPanelProps) => {
  const { t } = useLocalization();
  const [chosenQueryId, setChosenQueryId] = useState<string | null>(null);
  const [chosenTab, setChosenTab] = useState<ReasoningTab>(DEFAULT_REASONING_TAB);
  const [selection, setSelection] = useState<NodeSelection | null>(null);

  const { turns, hasSelfHealingErrors, hasModelReasoning, isStreaming } = conversation;
  const turn = selectedTurn(turns, chosenQueryId);

  // Which pages exist depends on what there is to show and on who is reading.
  // A page the reader may not open is absent rather than present and refused,
  // and the flow is absent until a turn has routed — so the page the panel
  // opens on is resolved against the same list the strip draws.
  const scope = { isOwner, hasFlow: flowTurns.length > 0 };
  const tabs = visibleReasoningTabs(scope);
  const tab = resolveReasoningTab(chosenTab, scope);

  const selectTurn = useCallback((queryId: string) => {
    setChosenQueryId(queryId);
    // The block that was open belongs to the turn being left. Keeping its card
    // beside another turn's evidence would explain the wrong turn.
    setSelection(null);
  }, []);

  const selectNode = useCallback((nodeId: string, data: NodeData) => {
    setSelection({ nodeId, data });
    if (data.queryId) setChosenQueryId(data.queryId);
  }, []);

  const clearNode = useCallback(() => setSelection(null), []);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 md:flex-row md:gap-3">
      <TurnRail turns={turns} selectedQueryId={turn?.queryId ?? null} onSelect={selectTurn} />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/60 bg-background/60">
        <header className="flex shrink-0 flex-col gap-1.5 border-b border-border/60 px-2 py-1.5 sm:flex-row sm:items-center sm:gap-3">
          <TabStrip tabs={tabs} active={tab} onSelect={setChosenTab} />

          {/* What is true of the turn as a whole, said once for every page. */}
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 text-[11px] sm:ml-auto",
              hasSelfHealingErrors ? "text-highlight/80" : "text-secondary/60",
            )}
          >
            {turn && (
              <span className="font-medium uppercase tracking-wide">
                {t("chat.traceTurn", { n: turn.index + 1 })}
              </span>
            )}
            {turn?.trace && (
              <span className="tabular-nums">{formatDuration(turn.trace.duration_ms)}</span>
            )}
            {hasModelReasoning && (
              <span className="rounded-full border border-secondary/25 px-1.5 py-0.5 text-[9.5px] uppercase tracking-wide text-secondary/70">
                {t("chat.reasoningModel")}
              </span>
            )}
            {isStreaming && (
              <motion.span
                aria-hidden
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  hasSelfHealingErrors ? "bg-highlight" : "bg-accent",
                )}
                animate={{ scale: [1, 1.35, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
          </div>
        </header>

        <div
          role="tabpanel"
          id={REASONING_BODY_ID}
          aria-labelledby={`reasoning-tab-${tab}`}
          className="flex min-h-0 flex-1 flex-col"
        >
          {tab === "flow" ? (
            // The canvas owns its height: a scroll container around it would
            // give it nothing to measure, and a second scroll owner inside the
            // page would hide the first section on open.
            <FlowTab
              turns={flowTurns}
              selection={selection}
              focusedQueryId={turn?.queryId ?? null}
              onSelect={selectNode}
              onClear={clearNode}
            />
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              {tab === "overview" && <OverviewTab turn={turn} />}
              {tab === "evidence" && <EvidenceTab turn={turn} />}
              {tab === "timing" && <TimingTab turn={turn} />}
              {tab === "prompts" && <PromptsTab queryId={turn?.queryId ?? null} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReasoningPanel;
