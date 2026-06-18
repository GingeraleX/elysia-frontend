import type { EdgePayload, GraphPayload } from "@enviria/contracts";
import { Query } from "@/domain/chat";
import { at } from "@/lib/narrow";

/**
 * Helpers that map a conversation's turns onto the flow view.
 *
 * The flow view is the graph/edge protocol: each turn carries the `graph` the
 * backend emitted once (every node the agent could reach) plus the `edges` it
 * actually traversed (each hop carrying its decision reasoning). These helpers
 * turn that per-query state into the turns the canvas draws, and answer the
 * small questions the layout asks — which node a turn ended on, what reasoning
 * led into a node, and which nodes the traversal lit up.
 */

/** One turn of the flow view: the graph available that turn + the hops taken. */
export type FlowTurn = {
  /**
   * The conversation's own id for the turn, or null for the available graph
   * shown before the first answer.
   *
   * The flow is one page of the reasoning panel, and selecting a node selects
   * that turn on every other page. Those pages address a turn by its query id,
   * so the drawn turn has to carry it: its position in this list is not it,
   * because turns that never routed are not drawn at all.
   */
  queryId: string | null;
  /**
   * The turn's position in the conversation, counting from zero.
   *
   * Not this list's own position: turns that never routed are not drawn, so
   * the connector between two drawn turns has to read the number off the
   * conversation rather than count the drawings.
   */
  index: number;
  name: string;
  graph: GraphPayload;
  edges: EdgePayload[];
};

/**
 * Build the flow-view turns from a conversation's queries.
 *
 * Only turns that have routed (carry a `graph`) are drawn, in query order. When
 * none has routed yet — a fresh conversation before its first answer — the
 * available graph from `/init/tree` is shown once so the canvas is never empty.
 */
export function buildFlowTurns(
  queries: { [key: string]: Query },
  initialGraph: GraphPayload | null,
): FlowTurn[] {
  const turns = Object.entries(queries)
    .filter(([, query]) => query.graph)
    .sort((a, b) => a[1].index - b[1].index)
    .map(([queryId, query]) => ({
      queryId,
      index: query.index,
      name: query.query,
      graph: query.graph as GraphPayload,
      edges: query.edges ?? [],
    }));

  if (turns.length === 0 && initialGraph) {
    return [{ queryId: null, index: 0, name: "", graph: initialGraph, edges: [] }];
  }
  return turns;
}

/** The node a turn's traversal ends on — the last hop's target. */
export function answerLeafOf(edges: EdgePayload[]): string | null {
  if (edges.length === 0) return null;
  return at(edges, edges.length - 1, "last hop").to;
}

/**
 * The reasoning carried onto a node by the hop that entered it. Decision
 * reasoning lives on edges, never on nodes, so the flow view reads it back here.
 * The last hop into a node wins when a node is entered more than once.
 */
export function reasoningForNode(edges: EdgePayload[], nodeId: string): string | undefined {
  for (let i = edges.length - 1; i >= 0; i--) {
    const hop = at(edges, i, "hop");
    if (hop.to === nodeId) return hop.reasoning;
  }
  return undefined;
}

/** Every node the traversal passed through — the union of each hop's endpoints. */
export function traversedNodes(edges: EdgePayload[]): Set<string> {
  const set = new Set<string>();
  for (const e of edges) {
    set.add(e.from);
    set.add(e.to);
  }
  return set;
}

/**
 * The number of the hop that took an edge — the first hop of the turn is 1.
 *
 * Undefined for an edge the walk did not take: the flow view numbers the path
 * that was walked, not the branches that were available.
 */
export function hopNumberForEdge(
  edges: EdgePayload[],
  from: string,
  to: string,
): number | undefined {
  for (const [index, hop] of edges.entries()) {
    if (hop.from === from && hop.to === to) return index + 1;
  }
  return undefined;
}

/**
 * The hop at which the walk reached a node.
 *
 * The node the walk started at has no number: nothing reached it, the walk
 * began there.
 */
export function hopNumberForNode(edges: EdgePayload[], nodeId: string): number | undefined {
  for (const [index, hop] of edges.entries()) {
    if (hop.to === nodeId) return index + 1;
  }
  return undefined;
}

/** The id of a graph's root node, or null when it has none. */
export function rootNodeIdOf(graph: GraphPayload): string | null {
  for (const [id, node] of Object.entries(graph.nodes)) {
    if (node.is_root) return id;
  }
  return null;
}
