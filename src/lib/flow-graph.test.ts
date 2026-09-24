/**
 * flow-graph.test.ts — the path the flow view draws.
 *
 * The flow view shows the graph the turn could have taken and lights up the
 * hops it did take. Once a turn can run more than one tool, "which hops" is no
 * longer enough: a reader has to see the *order* the walk went in, or a graph
 * with two lit branches reads as two turns rather than one.
 *
 * These cases pin the numbering: the hop an edge was taken on, and the hop a
 * node was reached on. Both say nothing rather than guess — a node the walk
 * never reached has no hop, and an edge it never took has none either.
 *
 * They also pin which turn a drawn turn belongs to. The flow view is one tab
 * of the reasoning panel now, and clicking a node has to select that turn on
 * every other tab — so a drawn turn has to carry the conversation's own query
 * id, not merely its position in the drawn list.
 */
import { describe, expect, it } from "bun:test";
import type { EdgePayload, GraphPayload } from "@enviria/contracts";
import type { Query } from "@/domain/chat";
import { buildFlowTurns, hopNumberForEdge, hopNumberForNode } from "./flow-graph";

/** One hop of a walk, from one node to the next. */
function hop(from: string, to: string): EdgePayload {
  return { from, to, reasoning: "", tree_index: 0, reset_tree: false };
}

/** The smallest graph a turn can route through. */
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
  },
  edges: [],
};

/** A query of a conversation, as the store keeps it. */
function query(overrides: Partial<Query> & { id: string }): Query {
  return {
    query: "a question",
    messages: [],
    finished: true,
    query_start: new Date(0),
    query_end: new Date(1),
    feedback: null,
    NER: null,
    index: 0,
    ...overrides,
  };
}

/** The hops of a walk that went root → query → aggregate. */
const WALK: EdgePayload[] = [hop("root", "query"), hop("query", "aggregate")];

/**
 * The hops of a fan-out: two branches run at once, each with its own answer
 * leaf, and the turn's steps are numbered in the order the branches were taken.
 */
const FANOUT: EdgePayload[] = [
  hop("root", "query"),
  hop("query", "query_text_response"),
  hop("root", "silkode"),
  hop("silkode", "silkode_text_response"),
];

describe("the hop an edge was taken on", () => {
  it("numbers the hops in the order they were taken", () => {
    expect(hopNumberForEdge(WALK, "root", "query")).toBe(1);
    expect(hopNumberForEdge(WALK, "query", "aggregate")).toBe(2);
  });

  it("says nothing about an edge the walk did not take", () => {
    // The graph carries every branch the router could have taken; only the
    // ones the walk took are numbered.
    expect(hopNumberForEdge(WALK, "root", "aggregate")).toBeUndefined();
  });

  it("says nothing about an edge of a walk that took none", () => {
    expect(hopNumberForEdge([], "root", "query")).toBeUndefined();
  });
});

describe("the hop a node was reached on", () => {
  it("numbers the node the walk stepped into", () => {
    expect(hopNumberForNode(WALK, "query")).toBe(1);
    expect(hopNumberForNode(WALK, "aggregate")).toBe(2);
  });

  it("says nothing about the node the walk started at", () => {
    // Nothing reached the root: the walk began there.
    expect(hopNumberForNode(WALK, "root")).toBeUndefined();
  });

  it("says nothing about a node the walk never reached", () => {
    expect(hopNumberForNode(WALK, "visualize")).toBeUndefined();
  });
});

describe("the hops of a fan-out", () => {
  it("numbers the branches in the order they were taken", () => {
    expect(hopNumberForEdge(FANOUT, "root", "query")).toBe(1);
    expect(hopNumberForEdge(FANOUT, "query", "query_text_response")).toBe(2);
    expect(hopNumberForEdge(FANOUT, "root", "silkode")).toBe(3);
    expect(hopNumberForEdge(FANOUT, "silkode", "silkode_text_response")).toBe(4);
  });

  it("numbers the node each branch stepped into", () => {
    expect(hopNumberForNode(FANOUT, "query")).toBe(1);
    expect(hopNumberForNode(FANOUT, "query_text_response")).toBe(2);
    expect(hopNumberForNode(FANOUT, "silkode")).toBe(3);
    expect(hopNumberForNode(FANOUT, "silkode_text_response")).toBe(4);
  });
});

describe("the turns the flow view draws", () => {
  it("carries the conversation's own id for each turn", () => {
    // The rail, the overview and the waterfall all address a turn by its query
    // id. A drawn turn that only knows its position cannot be matched to them.
    const turns = buildFlowTurns({ q1: query({ id: "q1", graph: GRAPH }) }, null);

    expect(turns.map((turn) => turn.queryId)).toEqual(["q1"]);
  });

  it("draws only the turns that routed, in the order they happened", () => {
    const turns = buildFlowTurns(
      {
        second: query({ id: "second", index: 1, graph: GRAPH }),
        unrouted: query({ id: "unrouted", index: 2 }),
        first: query({ id: "first", index: 0, graph: GRAPH }),
      },
      null,
    );

    expect(turns.map((turn) => turn.queryId)).toEqual(["first", "second"]);
  });

  it("names no turn for the graph shown before the first answer", () => {
    // The available graph is not a turn: nothing walked it, so selecting a
    // node of it must not select a turn that does not exist.
    const turns = buildFlowTurns({}, GRAPH);

    expect(turns).toHaveLength(1);
    expect(turns[0]?.queryId).toBeNull();
  });

  it("draws nothing when no turn routed and no graph is available", () => {
    expect(buildFlowTurns({ q1: query({ id: "q1" }) }, null)).toEqual([]);
  });

  it("keeps the conversation's own numbering, not the drawing's", () => {
    // The first turn never routed, so the second is drawn first. The connector
    // into it must still call it turn 2, or the canvas names a turn that is
    // not the one the rail has selected.
    const turns = buildFlowTurns(
      {
        first: query({ id: "first", index: 0 }),
        second: query({ id: "second", index: 1, graph: GRAPH }),
      },
      null,
    );

    expect(turns.map((turn) => turn.index)).toEqual([1]);
  });
});
