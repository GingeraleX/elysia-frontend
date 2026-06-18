/**
 * flow-nodes.test.ts — the picture the flow view draws for one turn.
 *
 * The canvas is a component; what it draws is data. The data has to say which
 * hops the walk took and in what order: a turn that runs two tools draws two
 * lit edges, and without the numbering a reader cannot tell that one path was
 * walked rather than two turns answered.
 *
 * These cases pin that picture: the number on every edge the walk took, the
 * number on every node the walk reached, and silence about the branches that
 * were available but not taken.
 */
import { describe, expect, it } from "bun:test";
import type { GraphPayload } from "@enviria/contracts";
import {
  buildTurnElements,
  framedNodeIds,
  NODE_HEIGHT,
  NODE_WIDTH,
  stackTurns,
} from "./flow-nodes";
import type { FlowTurn } from "./flow-graph";

/** A graph with one branch the walk took and one it did not. */
const GRAPH: GraphPayload = {
  nodes: {
    root: {
      id: "root",
      name: "Root",
      description: null,
      instruction: null,
      is_branch: true,
      is_root: true,
    },
    query: {
      id: "query",
      name: "Search",
      description: null,
      instruction: null,
      is_branch: true,
      is_root: false,
    },
    aggregate: {
      id: "aggregate",
      name: "Aggregate",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    },
    visualize: {
      id: "visualize",
      name: "Visualize",
      description: null,
      instruction: null,
      is_branch: false,
      is_root: false,
    },
  },
  edges: [
    ["root", "query"],
    ["query", "aggregate"],
    ["root", "visualize"],
  ],
};

/** The turn that walked root → query → aggregate. */
const TURN: FlowTurn = {
  queryId: "q1",
  index: 0,
  name: "a question",
  graph: GRAPH,
  edges: [
    {
      from: "root",
      to: "query",
      reasoning: "The question asks about orders.",
      tree_index: 0,
      reset_tree: true,
    },
    {
      from: "query",
      to: "aggregate",
      reasoning: "Retrieved 3 record(s).",
      tree_index: 0,
      reset_tree: false,
    },
  ],
};

/** The second turn of the conversation, walking the other branch. */
const SECOND: FlowTurn = {
  ...TURN,
  queryId: "q2",
  index: 1,
  edges: [
    {
      from: "root",
      to: "visualize",
      reasoning: "The question asks for a chart.",
      tree_index: 1,
      reset_tree: true,
    },
  ],
};

/** The label of the edge between two nodes of the first turn. */
function labelOf(edges: ReturnType<typeof buildTurnElements>["edges"], from: string, to: string) {
  return edges.find((edge) => edge.source === `0:${from}` && edge.target === `0:${to}`)?.label;
}

/** The hop a node of the first turn was reached on. */
function hopOf(nodes: ReturnType<typeof buildTurnElements>["nodes"], nodeId: string) {
  return nodes.find((node) => node.id === `0:${nodeId}`)?.data.hop;
}

describe("the edges of one turn", () => {
  it("numbers every edge the walk took, in order", () => {
    const { edges } = buildTurnElements(TURN, 0);

    expect(labelOf(edges, "root", "query")).toBe("1");
    expect(labelOf(edges, "query", "aggregate")).toBe("2");
  });

  it("leaves the edges the walk did not take unnumbered", () => {
    const { edges } = buildTurnElements(TURN, 0);

    expect(labelOf(edges, "root", "visualize")).toBeUndefined();
  });
});

describe("the nodes of one turn", () => {
  it("numbers the nodes the walk reached", () => {
    const { nodes } = buildTurnElements(TURN, 0);

    expect(hopOf(nodes, "query")).toBe(1);
    expect(hopOf(nodes, "aggregate")).toBe(2);
  });

  it("gives no number to the node the walk started at", () => {
    const { nodes } = buildTurnElements(TURN, 0);

    expect(hopOf(nodes, "root")).toBeUndefined();
  });

  it("gives no number to a branch the walk did not take", () => {
    const { nodes } = buildTurnElements(TURN, 0);

    expect(hopOf(nodes, "visualize")).toBeUndefined();
  });
});

describe("the turn a node belongs to", () => {
  it("stamps every node with the turn's query id", () => {
    // Clicking a node selects its turn on every other tab, so the node has to
    // know which turn it is part of — its position on the canvas is not it.
    const { nodes } = buildTurnElements(TURN, 3);

    expect(nodes.map((node) => node.data.queryId)).toEqual(["q1", "q1", "q1", "q1"]);
  });

  it("stamps nothing for the graph shown before the first answer", () => {
    const { nodes } = buildTurnElements({ ...TURN, queryId: null }, 0);

    expect(nodes.every((node) => node.data.queryId === undefined)).toBe(true);
  });

  it("keeps the graph's own id beside the namespaced one", () => {
    // Two turns draw the same graph, so the canvas id is namespaced and the
    // node's own id is not: the detail card names the node, not the drawing.
    const { nodes } = buildTurnElements(TURN, 2);
    const node = nodes.find((entry) => entry.id === "2:query");

    expect(node?.data.originalId).toBe("query");
  });
});

describe("the stack of turns on one canvas", () => {
  /** The band of the canvas one turn's nodes occupy. */
  function bandOf(nodes: ReturnType<typeof stackTurns>["nodes"], queryId: string) {
    const ys = nodes.filter((node) => node.data.queryId === queryId).map((node) => node.position.y);
    return { top: Math.min(...ys), bottom: Math.max(...ys) + NODE_HEIGHT };
  }

  it("leaves a node's height between one turn and the next", () => {
    // The layout this replaced offset each turn by a sine of its index, which
    // put a wide turn's branches inside the next turn's box. The gap is also
    // what the join's label sits in: two turns that touch are two turns
    // nobody can read.
    const { nodes } = stackTurns([TURN, SECOND], (turn) => `Turn ${turn.index + 1}`);
    const first = bandOf(nodes, "q1");
    const second = bandOf(nodes, "q2");

    expect(second.top - first.bottom).toBeGreaterThanOrEqual(NODE_HEIGHT);
  });

  it("centres every turn on the same axis", () => {
    // A stack that drifted sideways would run off the canvas as the
    // conversation grew, and the reader would have to pan to find turn five.
    const { nodes } = stackTurns([TURN, SECOND], (turn) => `Turn ${turn.index + 1}`);
    const centres = ["q1", "q2"].map((queryId) => {
      const xs = nodes
        .filter((node) => node.data.queryId === queryId)
        .map((node) => node.position.x);
      return (Math.min(...xs) + Math.max(...xs) + NODE_WIDTH) / 2;
    });

    expect(centres[0]).toBeCloseTo(centres[1] ?? 0, 6);
  });

  it("joins one turn's answer to the next turn's root", () => {
    const { edges } = stackTurns([TURN, SECOND], (turn) => `Turn ${turn.index + 1}`);
    const join = edges.find((edge) => edge.source === "0:aggregate" && edge.target === "1:root");

    expect(join).toBeDefined();
  });

  it("numbers the join with the conversation's own turn number", () => {
    // The connector announces the turn that is about to be drawn. Counting the
    // drawings would announce "Turn 2" for the conversation's third turn,
    // because a turn that never routed is not drawn at all.
    const { edges } = stackTurns(
      [TURN, { ...SECOND, index: 4 }],
      (turn) => `Turn ${turn.index + 1}`,
    );
    const join = edges.find((edge) => edge.source === "0:aggregate");

    expect(join?.label).toBe("Turn 5");
  });

  it("draws nothing for a conversation that has not routed", () => {
    expect(stackTurns([], () => "")).toEqual({ nodes: [], edges: [] });
  });
});

describe("what the camera frames when a turn is opened", () => {
  it("frames the path the walk took rather than every branch there was", () => {
    // The graph is a fan of every tool the tenant has. Fitting all of it puts
    // fourteen cards across the canvas at a zoom where none of their names can
    // be read — and the flow is the page the panel opens on.
    const { nodes } = stackTurns([TURN], () => "Turn 1");

    expect(framedNodeIds(nodes, "q1").sort()).toEqual(["0:aggregate", "0:query", "0:root"]);
  });

  it("keeps the branches of another turn out of the frame", () => {
    const { nodes } = stackTurns([TURN, SECOND], () => "Turn");

    expect(framedNodeIds(nodes, "q2").every((id) => id.startsWith("1:"))).toBe(true);
  });

  it("frames the whole graph for a turn that has not walked one yet", () => {
    // Nothing is lit, so there is no path to prefer: the graph that is
    // available is the only thing there is to show.
    const { nodes } = stackTurns([{ ...TURN, edges: [] }], () => "Turn 1");

    expect(framedNodeIds(nodes, "q1").sort()).toEqual([
      "0:aggregate",
      "0:query",
      "0:root",
      "0:visualize",
    ]);
  });

  it("frames everything when no turn is chosen", () => {
    const { nodes } = stackTurns([TURN, SECOND], () => "Turn");

    expect(framedNodeIds(nodes, null)).toEqual(nodes.map((node) => node.id));
  });

  it("frames nothing for a canvas with nothing on it", () => {
    expect(framedNodeIds([], "q1")).toEqual([]);
  });

  it("frames the whole canvas for a turn that was never drawn", () => {
    // A turn that did not route contributes no nodes. An empty frame would
    // leave the camera wherever it happened to be.
    const { nodes } = stackTurns([TURN], () => "Turn 1");

    expect(framedNodeIds(nodes, "q-never-routed")).toEqual(nodes.map((node) => node.id));
  });
});

describe("where the walk sits in the frame", () => {
  /** The x of one node of the first turn. */
  function xOf(nodes: ReturnType<typeof buildTurnElements>["nodes"], nodeId: string) {
    return nodes.find((node) => node.id === `0:${nodeId}`)?.position.x;
  }

  it("puts the root above the branch the walk took", () => {
    // The layout centres the root over the whole fan, so on a seven-tool graph
    // it sits a thousand pixels from the branch that ran. Framing the walk then
    // meant framing that distance: measured at 0.4 zoom on a desktop and 0.19
    // on a phone, where no card's name could be read — on the page the panel
    // opens on. Above the taken branch, the walk is one column and the frame is
    // one card wide.
    const { nodes } = buildTurnElements(TURN, 0);

    expect(xOf(nodes, "root")).toBe(xOf(nodes, "query"));
  });

  it("leaves the root where the layout put it when nothing walked", () => {
    // No branch was taken, so there is none to prefer: the graph available is
    // the picture, and it is framed whole.
    const walked = buildTurnElements(TURN, 0);
    const idle = buildTurnElements({ ...TURN, edges: [] }, 0);

    expect(xOf(idle.nodes, "root")).not.toBe(xOf(walked.nodes, "root"));
  });

  it("keeps the whole walk inside one card's width", () => {
    // What the frame is worth: the bounding box the camera fits is the path,
    // and the path is a column. Anything wider is the fan pulling it out.
    const { nodes } = buildTurnElements(TURN, 0);
    const walked = nodes.filter((node) => node.data.choosen);
    const left = Math.min(...walked.map((node) => node.position.x));
    const right = Math.max(...walked.map((node) => node.position.x));

    expect(right - left).toBeLessThan(NODE_WIDTH);
  });
});
