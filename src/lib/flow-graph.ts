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

/**
 * One entry of the persisted `rebuild` array. The backend stores either a
 * compact `{ role, content, query_id }` turn or a full `Message`, and both are
 * read loosely here — so the shape stays open and consumers narrow on `role`.
 * Assistant turns also carry the persisted `graph` / `edges` / `preset_id`.
 */
export type RebuildEntry = {
  role?: string;
  content?: string;
  query_id?: string;
  [key: string]: unknown;
};

/** One turn of the flow view: the graph available that turn + the hops taken. */
export type FlowTurn = {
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
  const turns = Object.values(queries)
    .filter((q) => q.graph)
    .sort((a, b) => a.index - b.index)
    .map((q) => ({
      name: q.query,
      graph: q.graph as GraphPayload,
      edges: q.edges ?? [],
    }));

  if (turns.length === 0 && initialGraph) {
    return [{ name: "", graph: initialGraph, edges: [] }];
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

/** The id of a graph's root node, or null when it has none. */
export function rootNodeIdOf(graph: GraphPayload): string | null {
  for (const [id, node] of Object.entries(graph.nodes)) {
    if (node.is_root) return id;
  }
  return null;
}
