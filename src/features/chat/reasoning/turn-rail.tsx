"use client";

import { useLocalization } from "@/contexts/localization-context";
import type { ChatTurn } from "@/lib/chat-turns";
import { explainTurn } from "@/lib/trace-explainer";
import { explainTool } from "@/lib/tool-explainer";
import { cn } from "@/lib/utils";

/**
 * The turns of the conversation, beside the page that explains one of them.
 *
 * A turn is the unit of work, so the panel shows one at a time and this is how
 * the reader chooses which. It names each turn by its number and by the tool
 * it ran, in the reader's own words: two turns of one conversation are usually
 * two different questions about the same data, and "3 · Totals and averages"
 * tells them apart before either is opened.
 *
 * Two shapes, one list. A column on a screen wide enough for it, and a select
 * on a phone, where a second column would leave the page itself no room. Only
 * one of them is rendered visible at a time, so the reader is never offered
 * two controls for one choice.
 */

interface TurnRailProps {
  /** Every turn of the conversation, oldest first. */
  turns: ChatTurn[];
  /** The turn the panel is showing. */
  selectedQueryId: string | null;
  onSelect?: (queryId: string) => void;
}

/**
 * What a turn ran, in the reader's words — or nothing while it is running.
 *
 * A turn that ran several sources at once is named by all of them: a fan-out
 * gathered from the documents and the ERP together, and naming only one of
 * them would tell the reader half of what happened.
 */
function labelOf(turn: ChatTurn, t: (key: string) => string): string {
  const tools = explainTurn(turn.trace)?.tools ?? [];
  return tools
    .map((tool) => {
      const explained = explainTool(tool);
      return explained.labelKey ? t(explained.labelKey) : explained.id;
    })
    .join(" + ");
}

/** One turn of the column. */
function RailEntry({
  turn,
  label,
  selected,
  onSelect,
}: {
  turn: ChatTurn;
  label: string;
  selected: boolean;
  onSelect?: (queryId: string) => void;
}) {
  return (
    <button
      type="button"
      data-turn={turn.queryId}
      aria-pressed={selected}
      onClick={() => onSelect?.(turn.queryId)}
      className={cn(
        "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
        selected
          ? "border-accent/50 bg-accent/15 text-accent"
          : "border-transparent text-secondary hover:bg-foreground/5 hover:text-primary",
      )}
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-border/60 text-[10.5px] font-semibold tabular-nums">
        {turn.index + 1}
      </span>
      <span className="min-w-0 flex-1 truncate text-[11.5px]">{label}</span>
      {/* A turn with no trace has not finished: the dot is the only thing that
          says so without a word the rail has no room for. */}
      {!turn.trace && (
        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
      )}
    </button>
  );
}

const TurnRail = ({ turns, selectedQueryId, onSelect }: TurnRailProps) => {
  const { t } = useLocalization();
  if (turns.length === 0) return null;

  const entries = turns.map((turn) => ({ turn, label: labelOf(turn, t) }));

  return (
    <>
      <div className="md:hidden">
        <label className="sr-only" htmlFor="reasoning-turn-select">
          {t("chat.reasoningSelectTurn")}
        </label>
        <select
          id="reasoning-turn-select"
          value={selectedQueryId ?? ""}
          onChange={(event) => onSelect?.(event.target.value)}
          className={cn(
            "w-full rounded-md border border-border/60 bg-background_alt/40 px-2 py-1.5 text-[12px] text-primary",
            "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
          )}
        >
          {entries.map(({ turn, label }) => (
            <option key={turn.queryId} value={turn.queryId}>
              {label ? `${turn.index + 1} · ${label}` : String(turn.index + 1)}
            </option>
          ))}
        </select>
      </div>

      <div
        role="group"
        aria-label={t("chat.reasoningSelectTurn")}
        data-testid="turn-rail"
        className="hidden w-44 shrink-0 flex-col gap-0.5 overflow-y-auto pr-0.5 md:flex"
      >
        {entries.map(({ turn, label }) => (
          <RailEntry
            key={turn.queryId}
            turn={turn}
            label={label}
            selected={turn.queryId === selectedQueryId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </>
  );
};

export default TurnRail;
