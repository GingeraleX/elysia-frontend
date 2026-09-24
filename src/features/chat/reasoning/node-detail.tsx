"use client";

import { X } from "lucide-react";
import { useLocalization } from "@/contexts/localization-context";
import type { NodeData } from "@/lib/flow-nodes";

/**
 * One step of the graph, explained where the reader is looking.
 *
 * This used to be a `fixed right-0 top-0 h-full w-96 z-50` drawer. Inside the
 * reasoning panel that covered the mode bar, the tab strip and — on a phone —
 * the entire page, so the way back to the canvas was underneath the thing it
 * was explaining. It is a card in the panel's own column now: the canvas keeps
 * its space, the card takes what is left, and nothing is ever covered.
 *
 * The prose is the graph author's own, so it is shown as written. Only the
 * headings around it are the application's, and those are localized.
 */

/** One named block of the step's own prose. */
function Detail({ label, text, tone }: { label: string; text: string; tone: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className={`text-[10.5px] font-medium uppercase tracking-wide ${tone}`}>{label}</h4>
      <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-primary/90">{text}</p>
    </div>
  );
}

interface NodeDetailProps {
  /** The step being explained, or null when none is selected. */
  node: NodeData | null;
  onClose: () => void;
}

const NodeDetail = ({ node, onClose }: NodeDetailProps) => {
  const { t } = useLocalization();
  if (!node) return null;

  return (
    <section
      aria-label={t("chat.nodeDetails")}
      data-testid="node-detail"
      className="max-h-52 shrink-0 overflow-y-auto border-t border-border/60 bg-background_alt/25 px-3 py-2.5"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] font-semibold text-primary">{node.text}</h3>
          {node.choosen && (
            <span className="mt-1 inline-block rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[10.5px] text-accent">
              {t("chat.nodeSelectedPath")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("general.close")}
          className="shrink-0 rounded-md p-1 text-secondary/60 transition-colors hover:bg-foreground/10 hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.9} />
        </button>
      </div>

      <div className="mt-2.5 flex flex-col gap-2.5">
        {node.reasoning && (
          <Detail label={t("chat.nodeWhy")} text={node.reasoning} tone="text-alt_color_a/80" />
        )}
        {node.description && (
          <Detail label={t("chat.nodeWhat")} text={node.description} tone="text-accent/80" />
        )}
        {node.instruction && (
          <Detail
            label={t("chat.nodeInstruction")}
            text={node.instruction}
            tone="text-highlight/80"
          />
        )}
        {node.originalId && (
          <p className="text-[10.5px] text-secondary/50">
            {t("chat.nodeId")}: <span className="font-mono">{node.originalId}</span>
          </p>
        )}
      </div>
    </section>
  );
};

export default NodeDetail;
