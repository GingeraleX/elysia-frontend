/**
 * graph-layout.ts — the layered layout a tree is drawn with.
 *
 * The flow view and the authoring canvas draw two different pictures of a
 * graph, and both lay it out the same way: dagre ranks the nodes, the root
 * ends up at the top and the branches spread out below it. The layout lives
 * here so the two pictures cannot drift apart — a canvas that laid its nodes
 * out differently from the flow view would draw the same graph two ways.
 *
 * The layout is a pure function over the elements, so a test can ask where a
 * node ended up without a canvas.
 */

import { Position, type Edge, type Node } from "@xyflow/react";
import dagre from "dagre";

/** The width of a node of the flow view. */
export const NODE_WIDTH = 300;

/** The height of a node of the flow view. */
export const NODE_HEIGHT = 100;

/** How a tree is laid out. */
export interface TreeLayoutOptions {
  /** The width of a node, in pixels. */
  width: number;
  /** The height of a node, in pixels. */
  height: number;
  /** Which way the tree grows: down (the default) or to the right. */
  direction?: "TB" | "LR";
}

/**
 * Lay the nodes out, top to bottom.
 *
 * A fresh graph per call keeps two pictures from accumulating stale nodes in a
 * shared layout instance.
 */
export function layoutTree<T extends Record<string, unknown>>(
  nodes: Node<T>[],
  edges: Edge[],
  options: TreeLayoutOptions,
): { nodes: Node<T>[]; edges: Edge[] } {
  const { width, height, direction = "TB" } = options;
  const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  const isHorizontal = direction === "LR";
  dagreGraph.setGraph({
    rankdir: direction,
    ranksep: 120, // Increased vertical spacing for better visual hierarchy
    nodesep: 150, // Increased horizontal spacing for more breathing room
  });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const laidOut = nodes.map((node) => {
    const placed = dagreGraph.node(node.id);
    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: {
        x: placed.x - width / 2,
        y: placed.y - height / 2,
      },
    };
  });

  return { nodes: laidOut, edges };
}
