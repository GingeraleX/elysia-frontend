"use client";

import { FileSearch, Info, Timer, Waypoints, WholeWord } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocalization } from "@/contexts/localization-context";
import { REASONING_TAB_LABELS, type ReasoningTab } from "@/lib/reasoning-tabs";
import { cn } from "@/lib/utils";

/**
 * The pages of the reasoning panel, as a strip.
 *
 * Which pages there are is decided by `reasoning-tabs`, not here: this draws
 * the list it is given and marks the one that is open. The icons belong to the
 * strip rather than to the vocabulary — a page's meaning is its label, and an
 * icon is only the shape a reader recognises before they read it.
 */

/** The icon of each page. A total map: a page without one would draw nothing. */
const TAB_ICONS: Record<ReasoningTab, LucideIcon> = {
  flow: Waypoints,
  overview: Info,
  evidence: FileSearch,
  timing: Timer,
  prompts: WholeWord,
};

/** The id of the body the strip controls, so a tab can point at what it opens. */
export const REASONING_BODY_ID = "reasoning-panel-body";

interface TabStripProps {
  /** The pages this reader may open, in order. */
  tabs: ReasoningTab[];
  /** The page that is open. */
  active: ReasoningTab;
  onSelect?: (tab: ReasoningTab) => void;
}

const TabStrip = ({ tabs, active, onSelect }: TabStripProps) => {
  const { t } = useLocalization();

  return (
    <div
      role="tablist"
      aria-label={t("chat.reasoning")}
      className="flex min-w-0 items-center gap-0.5 overflow-x-auto"
    >
      {tabs.map((tab) => {
        const Icon = TAB_ICONS[tab];
        const selected = tab === active;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`reasoning-tab-${tab}`}
            aria-selected={selected}
            aria-controls={REASONING_BODY_ID}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect?.(tab)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60",
              selected
                ? "border-accent/50 bg-accent/15 text-accent"
                : "border-transparent text-secondary hover:bg-foreground/5 hover:text-primary",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
            <span className="whitespace-nowrap">{t(REASONING_TAB_LABELS[tab])}</span>
          </button>
        );
      })}
    </div>
  );
};

export default TabStrip;
