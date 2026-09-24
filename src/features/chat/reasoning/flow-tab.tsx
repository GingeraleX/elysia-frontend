"use client";

import { ReactFlowProvider } from "@xyflow/react";
import { useLocalization } from "@/contexts/localization-context";
import type { FlowTurn } from "@/lib/flow-graph";
import type { NodeData } from "@/lib/flow-nodes";
import FlowDisplay from "../flow-display";
import NodeDetail from "./node-detail";

/**
 * The first page of the panel: the conversation as a graph.
 *
 * A turn is a walk through the graph the tenant authored, so the picture is
 * the fastest answer to "what did it do" — and it is the page the panel opens
 * on. Choosing a block chooses that turn everywhere else in the panel, which
 * is why the selection is handed in rather than kept here.
 *
 * The canvas gets the height that is left and the detail card takes only what
 * it needs, so opening a block never covers the canvas or the tab strip.
 */

/** The block the reader chose: its canvas id, and what it carries. */
export interface NodeSelection {
  nodeId: string;
  data: NodeData;
}

interface FlowTabProps {
  turns: FlowTurn[];
  selection: NodeSelection | null;
  /** The turn the other pages are showing. The camera follows it. */
  focusedQueryId: string | null;
  onSelect: (nodeId: string, data: NodeData) => void;
  onClear: () => void;
}

const FlowTab = ({ turns, selection, focusedQueryId, onSelect, onClear }: FlowTabProps) => {
  const { t } = useLocalization();

  if (turns.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-secondary/60">
        {t("chat.reasoningNoTurn")}
      </p>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">
        <ReactFlowProvider>
          <FlowDisplay
            turns={turns}
            selectedNodeId={selection?.nodeId ?? null}
            focusedQueryId={focusedQueryId}
            onSelectNode={onSelect}
          />
        </ReactFlowProvider>
      </div>
      <NodeDetail node={selection?.data ?? null} onClose={onClear} />
    </div>
  );
};

export default FlowTab;
