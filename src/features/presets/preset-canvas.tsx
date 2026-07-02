"use client";

/**
 * preset-canvas.tsx — the authoring canvas.
 *
 * The canvas is the fast way to shape a graph: a card is dragged onto a card
 * and the edge between them exists. It is not a second model — every gesture
 * on it is turned into an edit of the preset and handed to the editor, which
 * commits it to the same history the list commits to. A canvas that kept a
 * graph of its own would be a picture of a preset rather than the preset.
 *
 * Three things are worth knowing about how the picture is kept:
 *
 *  - The model decides what exists. The cards and the lines are read from the
 *    preset, one for one, so a card the model does not hold is not drawn.
 *
 *  - Where a card sits is the canvas's own state. A preset stores nodes and
 *    edges and no positions, so a card that was moved changes no node, takes no
 *    undo step, and is not saved.
 *
 *  - The gesture that changes the model is the one that joins two cards. The
 *    edges the graph cannot take are refused as they are drawn, by the same
 *    rule the list uses.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  ConnectionLineType,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import { Plus } from "lucide-react";

import "@xyflow/react/dist/style.css";

import { useLocalization } from "@/contexts/localization-context";
import type { PresetDraft } from "@/lib/api/presets";
import { canConnect } from "./preset-operations";
import {
  canvasContentKey,
  canvasEdit,
  canvasEdgeIndex,
  canvasNodeActions,
  moveCanvasNode,
  presetCanvasElements,
  type CanvasPositions,
  type PresetCanvasData,
} from "./preset-canvas-model";
import PresetNode from "./preset-node";

export interface PresetCanvasProps {
  /** The graph being edited. */
  draft: PresetDraft;
  /** Hand back the graph after a change. */
  onChange: (next: PresetDraft) => void;
}

/** The cards the canvas draws. One type, one card. */
const NODE_TYPES = { preset: PresetNode };

/**
 * The picture of a graph that has just changed, keeping what the canvas
 * measured.
 *
 * A measured card is a card ReactFlow knows the size of. A picture without the
 * measurement makes it measure every card again, and a card being measured is
 * a card that cannot be connected to.
 */
function reseed(
  previous: Node<PresetCanvasData>[],
  next: Node<PresetCanvasData>[],
): Node<PresetCanvasData>[] {
  const measured = new Map(previous.map((node) => [node.id, node.measured]));
  return next.map((node) => ({ ...node, measured: measured.get(node.id) }));
}

const PresetCanvas: React.FC<PresetCanvasProps> = ({ draft, onChange }) => {
  const { t } = useLocalization();
  const [positions, setPositions] = useState<CanvasPositions>({});
  const [newNodeName, setNewNodeName] = useState("");
  const [instance, setInstance] = useState<ReactFlowInstance<Node<PresetCanvasData>, Edge> | null>(
    null,
  );

  const elements = useMemo(() => presetCanvasElements(draft, positions), [draft, positions]);
  const [nodes, setNodes, applyNodeChanges] = useNodesState<Node<PresetCanvasData>>(elements.nodes);
  const [edges, setEdges, applyEdgeChanges] = useEdgesState<Edge>(elements.edges);

  // The picture follows the model: when the graph changes, the canvas is
  // re-read from it. A card that was moved is not a change of the graph, so
  // the picture is left alone then.
  const contentKey = canvasContentKey(draft);
  useEffect(() => {
    setNodes((current) => reseed(current, elements.nodes));
    setEdges(elements.edges);
    // The picture is read at the moment the graph changes, which is the only
    // moment it is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey]);

  // The cards carry what they may do to the model, and the model carries
  // their name and their flags.
  const cards = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        data: { ...node.data, ...canvasNodeActions(draft, node.id, onChange) },
      })),
    [nodes, draft, onChange],
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange<Node<PresetCanvasData>>[]) => {
      // Where a card sits is the canvas's own state: a preset stores no
      // positions, so a move changes no node and takes no undo step.
      for (const change of changes) {
        if (change.type !== "position" || !change.position) continue;
        const { id, position } = change;
        setPositions((current) => moveCanvasNode(current, id, position));
      }
      // A card that was removed is a change of the graph, so it goes to the
      // model — and the picture follows the model.
      const removals = changes.filter((change) => change.type === "remove");
      applyNodeChanges(changes.filter((change) => change.type !== "remove"));
      for (const removal of removals) {
        onChange(canvasEdit(draft, { kind: "remove", id: removal.id }));
      }
    },
    [applyNodeChanges, draft, onChange],
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange<Edge>[]) => {
      // A line that was cut is a change of the graph, so it goes to the model
      // by the index the model holds it at.
      const removals = changes.filter((change) => change.type === "remove");
      applyEdgeChanges(changes.filter((change) => change.type !== "remove"));
      for (const removal of removals) {
        const index = canvasEdgeIndex(draft, removal.id);
        if (index < 0) continue;
        onChange(canvasEdit(draft, { kind: "cut", index }));
      }
    },
    [applyEdgeChanges, draft, onChange],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      onChange(
        canvasEdit(draft, { kind: "connect", from: connection.source, to: connection.target }),
      );
    },
    [draft, onChange],
  );

  // A node the reader named is added to the graph the way the list adds one:
  // through the shared reducer. A name that cannot be a node is refused there,
  // and the text stays in the box rather than vanishing.
  const addNode = useCallback(() => {
    const next = canvasEdit(draft, { kind: "add", name: newNodeName });
    if (next === draft) return;
    onChange(next);
    setNewNodeName("");
  }, [draft, newNodeName, onChange]);

  // The edges the graph cannot take are refused as they are drawn, by the same
  // rule the list uses: one parent per node, no loop, no edge into the root.
  const isValidConnection = useCallback(
    (connection: Connection | Edge) => canConnect(draft, connection.source, connection.target),
    [draft],
  );

  // A graph that grew is a graph the reader cannot see all of, so the view
  // follows it. A graph that was only renamed is not.
  const shape = Object.keys(draft.nodes).join(",");
  useEffect(() => {
    instance?.fitView({ padding: 0.2, duration: 200 });
  }, [shape, instance]);

  return (
    <div>
      {/* The one control the canvas needs that a card cannot carry: a node has
          to be named before it can be drawn. */}
      <div className="mb-1.5 flex items-center gap-1.5">
        <input
          value={newNodeName}
          onChange={(event) => setNewNodeName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") addNode();
          }}
          placeholder={t("presets.addNode") || "Add node"}
          aria-label={t("presets.addNode") || "Add node"}
          className="h-8 min-w-0 flex-1 rounded-lg border border-border/60 bg-background px-2 text-[12px] text-primary outline-none focus:border-accent/50"
        />
        <button
          type="button"
          onClick={addNode}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-secondary transition-colors hover:bg-foreground_alt/40 hover:text-primary"
          title={t("presets.addNode") || "Add node"}
          aria-label={t("presets.addNode") || "Add node"}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
      <div className="h-[460px] w-full overflow-hidden rounded-lg border border-border/60 bg-background">
        <ReactFlow<Node<PresetCanvasData>, Edge>
          nodes={cards}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          isValidConnection={isValidConnection}
          onInit={setInstance}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          connectionLineType={ConnectionLineType.SmoothStep}
          deleteKeyCode={["Backspace", "Delete"]}
        >
          <Background gap={20} size={2} color="hsl(var(--foreground))" />
        </ReactFlow>
      </div>
    </div>
  );
};

export default PresetCanvas;
