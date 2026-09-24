/**
 * flow-nodes.ts — the picture the flow view draws for one turn.
 *
 * The canvas is a component; what it draws is data. Building that data here,
 * rather than inside the component, keeps it testable: a hop the walk took is
 * a numbered edge, and the numbering is the part that has to be right.
 *
 * The numbers count the *steps of the path*. The first edge the walk took is
 * step 1, the second is step 2, and so on — so a turn that ran two tools
 * draws a path the reader can follow, instead of two lit branches that could
 * be two turns. The trace counts the tools a turn ran, which is a different
 * number and is stated in the trace's own words.
 */

import { type Edge, type Node } from "@xyflow/react";

import {
  answerLeafOf,
  hopNumberForEdge,
  hopNumberForNode,
  reasoningForNode,
  rootNodeIdOf,
  traversedNodes,
  type FlowTurn,
} from "./flow-graph";
import { layoutTree, NODE_HEIGHT, NODE_WIDTH } from "./graph-layout";

/** What one node of the flow view carries. */
export type NodeData = {
  /** The node's name, in the reader's language. */
  text: string;
  description?: string;
  instruction?: string;
  /** The decision that led into this node. */
  reasoning?: string;
  /** The walk passed through this node. */
  choosen?: boolean;
  /** The node's own id in the graph, without the turn's namespace. */
  originalId?: string;
  /**
   * The turn this node was drawn for.
   *
   * Absent for the available graph shown before the first answer: nothing
   * walked it, so selecting one of its nodes selects no turn.
   */
  queryId?: string;
  /**
   * The step of the path at which the walk reached this node.
   *
   * Absent for the node the walk started at: nothing reached it.
   */
  hop?: number;
};

/** The elements one turn contributes to the canvas. */
export interface TurnElements {
  /** One node per node of the turn's graph. */
  nodes: Node<NodeData>[];
  /** One edge per edge of the turn's graph. */
  edges: Edge[];
  /** The node the turn's walk ended on. */
  leafNodeId: string | null;
  /** The node the turn's walk started at. */
  rootNodeId: string | null;
}

/**
 * The size of a node on the canvas.
 *
 * The layout itself lives in `graph-layout`, which the authoring canvas lays
 * its nodes out with as well: two pictures of the same graph should not be
 * laid out two ways.
 */
export { NODE_HEIGHT, NODE_WIDTH };

/**
 * Put the root above the branch the walk took.
 *
 * The layered layout centres the root over the whole fan, which on a seven-tool
 * graph is a thousand pixels from the branch that ran. The camera frames the
 * walk, so that distance became the frame: measured at 0.4 zoom on a desktop
 * and 0.19 on a phone, where no card's name could be read — on the page the
 * panel opens on. Above the taken branch the walk is one column and the frame
 * is one card wide.
 *
 * The root is alone on its rank, so moving it sideways cannot collide with
 * another node, and every edge still joins the same two nodes. A turn that
 * walked nothing has no branch to prefer and keeps the layout's own picture.
 */
function alignRootOverWalk(
  nodes: Node<NodeData>[],
  rootId: string | null,
  firstHop: string | undefined,
): Node<NodeData>[] {
  if (!rootId || !firstHop) return nodes;
  const target = nodes.find((node) => node.data.originalId === firstHop);
  if (!target) return nodes;
  return nodes.map((node) =>
    node.data.originalId === rootId
      ? { ...node, position: { ...node.position, x: target.position.x } }
      : node,
  );
}

/**
 * The nodes and edges of one turn, laid out for the canvas.
 *
 * Node ids are namespaced by the turn's index, so several turns can share one
 * canvas without colliding. The edges the walk took are lit up and numbered
 * with the step they were taken on; the branches it did not take stay plain,
 * because they are what *could* have happened and not what did.
 */
export function buildTurnElements(turn: FlowTurn, index: number): TurnElements {
  const flowNodes: Node<NodeData>[] = [];
  const flowEdges: Edge[] = [];
  const graph = turn.graph;

  const rfId = (nodeId: string) => `${index}:${nodeId}`;
  const traversed = traversedNodes(turn.edges);
  const takenEdges = new Set(turn.edges.map((edge) => `${edge.from}->${edge.to}`));

  // One node per graph node. A node is "chosen" when the traversal passed
  // through it; its reasoning is the hop that entered it (edges carry the
  // decision text, nodes never do).
  for (const [nodeId, graphNode] of Object.entries(graph.nodes)) {
    const hop = hopNumberForNode(turn.edges, nodeId);
    flowNodes.push({
      id: rfId(nodeId),
      type: "decision",
      data: {
        text: graphNode.name,
        description: graphNode.description ?? undefined,
        instruction: graphNode.instruction ?? undefined,
        choosen: traversed.has(nodeId),
        reasoning: reasoningForNode(turn.edges, nodeId),
        originalId: nodeId,
        ...(turn.queryId !== null ? { queryId: turn.queryId } : {}),
        ...(hop !== undefined ? { hop } : {}),
      },
      position: { x: 0, y: 0 },
    });
  }

  // Structural edges from the graph; lit up when the traversal took that hop.
  for (const [from, to] of graph.edges) {
    const taken = takenEdges.has(`${from}->${to}`);
    const hop = hopNumberForEdge(turn.edges, from, to);
    flowEdges.push({
      id: `edge-${rfId(from)}-${rfId(to)}`,
      source: rfId(from),
      target: rfId(to),
      type: "smoothstep",
      animated: taken,
      // The step the walk took this edge on: the path reads as a sequence.
      ...(taken && hop !== undefined
        ? {
            label: String(hop),
            labelStyle: { fill: "hsl(var(--accent))", fontWeight: "bold", fontSize: "12px" },
            labelBgStyle: {
              fill: "hsl(var(--background))",
              fillOpacity: 0.9,
              stroke: "hsl(var(--accent))",
              strokeWidth: 2,
            },
          }
        : {}),
      style: taken
        ? {
            stroke: "hsl(var(--accent))",
            strokeWidth: 3,
            filter: "drop-shadow(0 0 6px hsl(var(--accent) / 0.6))",
          }
        : {
            stroke: "hsl(var(--secondary) / 0.3)",
            strokeWidth: 1,
          },
    });
  }

  const leafId = answerLeafOf(turn.edges);
  const rootId = rootNodeIdOf(graph);
  const laidOut = layoutTree(flowNodes, flowEdges, {
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
  });
  return {
    nodes: alignRootOverWalk(laidOut.nodes, rootId, turn.edges[0]?.to),
    edges: laidOut.edges,
    leafNodeId: leafId ? rfId(leafId) : null,
    rootNodeId: rootId ? rfId(rootId) : null,
  };
}

/** The empty space between two turns of the stack, in canvas pixels. */
const TURN_GAP = 220;

/**
 * Every turn of the conversation, stacked down one axis.
 *
 * Each turn is laid out on its own and then placed under the previous one,
 * centred on x = 0. The layout this replaced offset each turn by a sine of its
 * index and nudged every node by a cosine of its position, which looked
 * organic and put a wide turn's branches inside the next turn's box — two
 * turns drawn on top of each other, with no way to tell which was which.
 *
 * A deterministic stack cannot overlap: the next turn starts below the lowest
 * node of this one, plus a gap wide enough for the join's label.
 *
 * `turnLabel` names the turn a join leads into. It is passed in rather than
 * read from the localization context so that this stays a pure function over
 * the conversation — and so the number it prints is the conversation's own,
 * not the position of the drawing.
 */
export function stackTurns(
  turns: FlowTurn[],
  turnLabel: (turn: FlowTurn) => string,
): { nodes: Node<NodeData>[]; edges: Edge[] } {
  const drawn = turns
    .map((turn, index) => ({ turn, elements: buildTurnElements(turn, index) }))
    .filter(({ elements }) => elements.nodes.length > 0);

  const nodes: Node<NodeData>[] = [];
  const edges: Edge[] = [];
  let top = 0;

  drawn.forEach(({ elements }, index) => {
    const xs = elements.nodes.map((node) => node.position.x);
    const ys = elements.nodes.map((node) => node.position.y);
    const left = Math.min(...xs);
    const centre = (left + Math.max(...xs) + NODE_WIDTH) / 2;
    const first = Math.min(...ys);
    const height = Math.max(...ys) + NODE_HEIGHT - first;

    for (const node of elements.nodes) {
      nodes.push({
        ...node,
        position: { x: node.position.x - centre, y: node.position.y - first + top },
      });
    }
    edges.push(...elements.edges);
    top += height + TURN_GAP;

    const next = drawn[index + 1];
    if (!elements.leafNodeId || !next?.elements.rootNodeId) return;
    edges.push({
      id: `turn-join-${index}-${index + 1}`,
      source: elements.leafNodeId,
      target: next.elements.rootNodeId,
      type: "smoothstep",
      animated: true,
      label: turnLabel(next.turn),
      labelStyle: { fill: "hsl(var(--highlight))", fontWeight: "bold", fontSize: "13px" },
      labelBgStyle: {
        fill: "hsl(var(--background))",
        fillOpacity: 0.9,
        stroke: "hsl(var(--highlight))",
        strokeWidth: 2,
      },
      style: {
        stroke: "hsl(var(--highlight))",
        strokeWidth: 4,
        strokeDasharray: "8,4",
      },
    });
  });

  return { nodes, edges };
}

/**
 * The nodes the camera frames when a turn is opened.
 *
 * The graph is a fan of every tool the tenant has, and fitting all of it puts
 * fourteen cards across the canvas at a zoom where none of their names can be
 * read. The flow is the page the panel opens on, so what it opens on has to be
 * legible: the reader is asking what this turn did, and the path it walked is
 * the answer. The branches it did not take are still drawn, a pan away.
 *
 * A turn that has not walked anything has no path to prefer, and a turn the
 * canvas never drew — one that did not route — has no nodes at all. Both fall
 * back to the wider picture rather than to an empty frame.
 */
export function framedNodeIds(nodes: readonly Node<NodeData>[], queryId: string | null): string[] {
  const all = nodes.map((node) => node.id);
  if (queryId === null) return all;

  const ofTurn = nodes.filter((node) => node.data.queryId === queryId);
  if (ofTurn.length === 0) return all;

  const walked = ofTurn.filter((node) => node.data.choosen);
  return (walked.length > 0 ? walked : ofTurn).map((node) => node.id);
}
