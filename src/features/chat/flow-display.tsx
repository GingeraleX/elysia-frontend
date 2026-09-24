"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import DecisionNode from "./nodes/decision";
import { framedNodeIds, stackTurns, type NodeData } from "@/lib/flow-nodes";
import type { FlowTurn } from "@/lib/flow-graph";
import { useLocalization } from "@/contexts/localization-context";

/**
 * The flow canvas.
 *
 * It draws the conversation as a stack of turns and owns nothing: which node
 * is selected and which turn the rest of the panel is showing come from
 * outside, because the other pages read the same choice. It used to own both,
 * which is why clicking a node opened a drawer over the page while every other
 * view went on talking about a different turn.
 *
 * Selection compares the canvas's own id. Node ids are namespaced by turn, so
 * comparing the graph's id — as this used to — lit the same node up in every
 * turn at once, and a reader could not see which turn they had clicked in.
 */

interface FlowDisplayProps {
  /** One entry per routed turn: the graph available then plus the hops taken. */
  turns: FlowTurn[];
  /** The canvas id of the selected node, or null. */
  selectedNodeId: string | null;
  /** The turn the panel is showing. The camera follows it, once per change. */
  focusedQueryId: string | null;
  onSelectNode: (nodeId: string, data: NodeData) => void;
}

/**
 * The canvas controls, in the app's own colours.
 *
 * The library reads these variables itself, so this is its theming API rather
 * than an override of its stylesheet — which is unlayered, and would win
 * against a utility class no matter how specific.
 */
const CONTROLS_THEME = {
  "--xy-controls-button-background-color": "hsl(var(--background) / 0.85)",
  "--xy-controls-button-background-color-hover": "hsl(var(--background_alt))",
  "--xy-controls-button-color": "hsl(var(--secondary))",
  "--xy-controls-button-color-hover": "hsl(var(--primary))",
  "--xy-controls-button-border-color": "hsl(var(--border) / 0.6)",
  "--xy-controls-box-shadow": "none",
} as CSSProperties;

const FlowDisplay = ({ turns, selectedNodeId, focusedQueryId, onSelectNode }: FlowDisplayProps) => {
  const { t } = useLocalization();
  const { fitView } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const stacked = useMemo(
    () => stackTurns(turns, (turn) => t("chat.traceTurn", { n: turn.index + 1 })),
    [turns, t],
  );

  useEffect(() => {
    setNodes(stacked.nodes.map((node) => ({ ...node, selected: node.id === selectedNodeId })));
    setEdges(stacked.edges);
  }, [stacked, selectedNodeId, setNodes, setEdges]);

  // The keyboard path. The pointer is the canvas's own `onNodeClick`, so the
  // node component is handed a stable callback and never remounts on select.
  const nodeTypes = useMemo(
    () => ({
      decision: (props: ComponentProps<typeof DecisionNode>) => (
        <DecisionNode {...props} onNodeClick={onSelectNode} />
      ),
    }),
    [onSelectNode],
  );

  /**
   * The turn the camera was last pointed at.
   *
   * Clicking a node changes the selected turn, and the panel hands that back
   * here — fitting the view again at that moment would zoom away from the node
   * the reader just clicked. Recording the turn before the click is what lets
   * the effect tell "the reader chose another turn" from "the reader clicked
   * inside the turn they were already on".
   */
  const lastFocus = useRef<string | null>(focusedQueryId);
  useEffect(() => {
    if (focusedQueryId === lastFocus.current) return;
    lastFocus.current = focusedQueryId;
    if (focusedQueryId === null) return;
    const ofTurn = framedNodeIds(stacked.nodes, focusedQueryId).map((id) => ({ id }));
    if (ofTurn.length === 0) return;
    void fitView({ nodes: ofTurn, padding: 0.25, maxZoom: 1, duration: 500 });
  }, [focusedQueryId, stacked, fitView]);

  const handleClick = useCallback(
    (_: MouseEvent, node: Node) => {
      const data = node.data as NodeData;
      // The camera is already on what the reader clicked. Adopting that node's
      // turn is about to come back as a new `focusedQueryId`; recording it here
      // is what stops the effect below from re-fitting and zooming away.
      lastFocus.current = data.queryId ?? null;
      onSelectNode(node.id, data);
    },
    [onSelectNode],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={handleClick}
      connectionLineType={ConnectionLineType.SmoothStep}
      nodesDraggable={false}
      nodesConnectable={false}
      // Selection is the panel's, not the canvas's: one choice drives every
      // page, so the canvas is told what is selected rather than deciding.
      elementsSelectable={false}
      panOnDrag
      zoomOnScroll
      minZoom={0.1}
      maxZoom={2}
      // The canvas's own screen-reader labels, in the reader's language. The
      // library ships English defaults, which would be the one untranslated
      // corner of an otherwise localized panel.
      ariaLabelConfig={{
        "controls.ariaLabel": t("chat.reasoningCanvasControls"),
        "controls.zoomIn.ariaLabel": t("chat.reasoningZoomIn"),
        "controls.zoomOut.ariaLabel": t("chat.reasoningZoomOut"),
        "controls.fitView.ariaLabel": t("chat.reasoningFitAll"),
      }}
      fitView
      // The opening frame is the walk, not the whole fan: see framedNodeIds.
      // Fitting every branch the tenant has left the cards a few pixels tall
      // on the page the panel opens on.
      fitViewOptions={{
        nodes: framedNodeIds(stacked.nodes, focusedQueryId).map((id) => ({ id })),
        padding: 0.25,
        minZoom: 0.15,
        maxZoom: 1,
      }}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1.5} color="hsl(var(--border))" />
      {/* The opening frame is one walk, so the rest of the stack is drawn
          off-camera. These are how it is reached without a wheel — which a
          phone does not have — and the fit button deliberately frames the whole
          conversation rather than the walk the panel opened on: a reader who
          asks for the whole picture means it. No lock: nothing here can be
          dragged, connected or selected, so it would toggle nothing. */}
      <Controls
        showInteractive={false}
        fitViewOptions={{ padding: 0.2, minZoom: 0.1, maxZoom: 1 }}
        className="overflow-hidden rounded-lg border border-border/60 backdrop-blur"
        style={CONTROLS_THEME}
      />
    </ReactFlow>
  );
};

export default FlowDisplay;
