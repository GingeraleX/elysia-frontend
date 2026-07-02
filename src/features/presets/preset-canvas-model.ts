/**
 * preset-canvas-model.ts — the picture the authoring canvas draws, and what it
 * does to the model.
 *
 * The canvas is a component; what it draws is data, and what it does to the
 * model is a decision. Both live here, away from React, so a test can ask
 * "what does the canvas do with this gesture?" without a canvas, a DOM or a
 * pointer.
 *
 * Two things are worth knowing about the shape of the picture:
 *
 *  - The cards are the model's nodes and the lines are the model's edges, one
 *    for one. A canvas that drew a graph of its own would be a picture of a
 *    preset rather than the preset, and the author would be editing something
 *    the runtime never sees.
 *
 *  - Where a card sits is the canvas's own state, not the model's. A preset
 *    stores nodes and edges; the place a card was dragged to is a picture of
 *    the model, so a move changes no node and no edge and takes no undo step.
 */

import type { Edge, Node } from "@xyflow/react";

import type { PresetDraft } from "@/lib/api/presets";
import { layoutTree } from "@/lib/graph-layout";
import { applyEdit } from "./preset-operations";

/** The width of a card on the authoring canvas. */
export const CANVAS_NODE_WIDTH = 220;

/** The height of a card on the authoring canvas. */
export const CANVAS_NODE_HEIGHT = 76;

/**
 * What a card of the authoring canvas carries.
 *
 * The first three fields are the node's own; the last two are what the card
 * does when it is used, and the canvas attaches them — they are not part of
 * the model, so they cannot come out of the picture builder.
 */
export type PresetCanvasData = {
  /** The name the author gave the node. */
  name: string;
  /** The node is the root: the walk starts here. */
  isRoot: boolean;
  /** The node asks the router; an answer node ends the walk. */
  isBranch: boolean;
  /** Rename the node. */
  onRename?: (name: string) => void;
  /** Remove the node and the edges that touched it. */
  onDelete?: () => void;
  /** Make the node the root the walk starts at. */
  onPromote?: () => void;
  /** Switch the node between asking the router and answering it. */
  onToggle?: () => void;
};

/** Where the author put each card. */
export type CanvasPositions = Record<string, { x: number; y: number }>;

/**
 * What the reader did on the canvas.
 *
 * The canvas's own vocabulary: a connection the reader dragged between two
 * cards, a card they deleted, a name they typed. `canvasEdit` is what turns
 * one of these into an edit of the model.
 */
export type CanvasEvent =
  /** A node was named and added to the graph. */
  | { kind: "add"; name: string }
  /** Two cards were dragged together. */
  | { kind: "connect"; from: string; to: string }
  /** A card was deleted. */
  | { kind: "remove"; id: string }
  /** A card was renamed. */
  | { kind: "rename"; id: string; name: string }
  /** A card was made the root the walk starts at. */
  | { kind: "promote"; id: string }
  /** A card was switched between asking and answering. */
  | { kind: "toggle"; id: string }
  /** A line was cut. */
  | { kind: "cut"; index: number };

/**
 * The id a line is drawn with.
 *
 * The canvas draws one line per edge of the model, so the id is how a line
 * finds its edge in the model again.
 */
export function canvasEdgeId(from: string, to: string): string {
  return `edge-${from}-${to}`;
}

/**
 * The edge of the model a drawn line stands for.
 *
 * The index is -1 when the model does not hold that line, which is what a
 * line cut twice, or a line of a graph that has changed underneath, looks like.
 */
export function canvasEdgeIndex(draft: PresetDraft, edgeId: string): number {
  return draft.edges.findIndex(([from, to]) => canvasEdgeId(from, to) === edgeId);
}

/**
 * A word for the content of a graph.
 *
 * Two drafts with the same word hold the same nodes and the same edges. The
 * canvas reads it to tell "the author changed the graph" from "the author moved
 * a card": the first re-reads the model, the second leaves the picture alone.
 */
export function canvasContentKey(draft: PresetDraft): string {
  const nodes = Object.entries(draft.nodes)
    .map(
      ([id, node]) =>
        `${id}:${node.name}:${node.is_root ? "r" : "-"}:${node.is_branch ? "b" : "-"}`,
    )
    .join(",");
  const edges = draft.edges.map(([from, to]) => `${from}>${to}`).join(",");
  return `${nodes}|${edges}`;
}

/**
 * The cards and the lines of a preset.
 *
 * One card per node of the model and one line per edge of the model, laid out
 * as a tree. A card the author moved keeps the place it was moved to; every
 * other card follows the layout.
 */
export function presetCanvasElements(
  draft: PresetDraft,
  positions: CanvasPositions = {},
): { nodes: Node<PresetCanvasData>[]; edges: Edge[] } {
  const nodes: Node<PresetCanvasData>[] = Object.entries(draft.nodes).map(([id, node]) => ({
    id,
    type: "preset",
    data: {
      name: node.name,
      isRoot: node.is_root,
      isBranch: node.is_branch,
    },
    position: { x: 0, y: 0 },
  }));

  const edges: Edge[] = draft.edges.map(([from, to]) => ({
    id: canvasEdgeId(from, to),
    source: from,
    target: to,
    type: "smoothstep",
  }));

  const laidOut = layoutTree(nodes, edges, {
    width: CANVAS_NODE_WIDTH,
    height: CANVAS_NODE_HEIGHT,
  });

  return {
    nodes: laidOut.nodes.map((node) => ({
      ...node,
      position: positions[node.id] ?? node.position,
    })),
    edges: laidOut.edges,
  };
}

/**
 * Remember where a card was dragged to.
 *
 * The canvas's own state: a preset stores no positions, so this map is not
 * saved, not undone and not shared with the list.
 */
export function moveCanvasNode(
  positions: CanvasPositions,
  id: string,
  position: { x: number; y: number },
): CanvasPositions {
  return { ...positions, [id]: { x: position.x, y: position.y } };
}

/**
 * What the canvas does to the model when the reader does something.
 *
 * Every event goes through the shared reducer, so the canvas and the list
 * change the model in exactly one way. A gesture the graph cannot take — an
 * edge that closes a loop, an edge into the root — is refused there, and the
 * canvas does not draw it either.
 */
export function canvasEdit(draft: PresetDraft, event: CanvasEvent): PresetDraft {
  switch (event.kind) {
    case "add":
      return applyEdit(draft, { kind: "addNode", name: event.name });
    case "connect":
      return applyEdit(draft, { kind: "connect", from: event.from, to: event.to });
    case "remove":
      return applyEdit(draft, { kind: "deleteNode", id: event.id });
    case "rename":
      return applyEdit(draft, { kind: "renameNode", id: event.id, name: event.name });
    case "promote":
      return applyEdit(draft, { kind: "setRoot", id: event.id });
    case "toggle":
      return applyEdit(draft, { kind: "toggleBranch", id: event.id });
    case "cut":
      return applyEdit(draft, { kind: "disconnect", index: event.index });
  }
}

/**
 * What a card of the canvas can do to the model.
 *
 * A card is a view of one node, and the things it can do — rename it, remove
 * it, make it the root, switch it between asking and answering — are edits of
 * the model, so they go through the shared reducer like every other edit. The
 * canvas attaches them to the card; they are not part of the picture, so they
 * cannot come out of the picture builder.
 */
export function canvasNodeActions(
  draft: PresetDraft,
  id: string,
  onChange: (next: PresetDraft) => void,
): {
  onRename: (name: string) => void;
  onDelete: () => void;
  onPromote: () => void;
  onToggle: () => void;
} {
  return {
    onRename: (name: string) => onChange(canvasEdit(draft, { kind: "rename", id, name })),
    onDelete: () => onChange(canvasEdit(draft, { kind: "remove", id })),
    onPromote: () => onChange(canvasEdit(draft, { kind: "promote", id })),
    onToggle: () => onChange(canvasEdit(draft, { kind: "toggle", id })),
  };
}
