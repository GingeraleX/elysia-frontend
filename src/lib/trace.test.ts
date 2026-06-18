/**
 * trace.test.ts — reading a persisted turn trace.
 *
 * The trace arrives as JSON the backend wrote into the conversation, so the
 * reader has to cope with three kinds of surprise: a conversation saved before
 * the trace existed (no trace at all), a trace from a newer backend (a shape
 * this reader does not know), and a hand-edited trace (fields of the wrong
 * type). None of them may throw, and none of them may invent data.
 */
import { describe, expect, it } from "bun:test";
import { decodeTurnTrace } from "./trace";

/** A trace as the backend writes it. */
const TRACE = {
  version: 1,
  duration_ms: 1234,
  steps: [
    {
      kind: "route",
      tool: "query",
      reason: "asked about orders",
      model: "qwen3",
      provider: "local",
      duration_ms: 42,
    },
    {
      kind: "retrieve",
      duration_ms: 180,
      retrieved: {
        count: 2,
        sources: [{ title: "Order 1", id: "doc-1" }, { title: "Order 2" }],
      },
    },
    {
      kind: "answer",
      model: "qwen3",
      provider: "local",
      prompt_chars: 900,
      response_chars: 120,
      thinking: "summarized",
      thinking_summary: "The model weighed the two orders.",
    },
  ],
};

describe("decodeTurnTrace", () => {
  it("decodes the steps the backend wrote", () => {
    const trace = decodeTurnTrace(TRACE);

    expect(trace?.version).toBe(1);
    expect(trace?.duration_ms).toBe(1234);
    expect(trace?.steps.map((step) => step.kind)).toEqual(["route", "retrieve", "answer"]);
    expect(trace?.steps[0]?.reason).toBe("asked about orders");
    expect(trace?.steps[1]?.retrieved?.sources).toEqual([
      { title: "Order 1", id: "doc-1" },
      { title: "Order 2" },
    ]);
    expect(trace?.steps[2]?.thinking_summary).toBe("The model weighed the two orders.");
  });

  it("reads nothing from a turn that has no trace", () => {
    // A conversation saved before the trace existed. It is not an error: the
    // reasoning view falls back to the live entries.
    expect(decodeTurnTrace(undefined)).toBeNull();
    expect(decodeTurnTrace(null)).toBeNull();
    expect(decodeTurnTrace("trace")).toBeNull();
  });

  it("refuses a trace version it does not know", () => {
    expect(decodeTurnTrace({ ...TRACE, version: 2 })).toBeNull();
  });

  it("drops a step of an unknown kind, and keeps the rest", () => {
    const trace = decodeTurnTrace({
      ...TRACE,
      steps: [...TRACE.steps, { kind: "telepathy" }],
    });

    expect(trace?.steps).toHaveLength(3);
  });

  it("drops a field of the wrong type rather than showing it", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "route", reason: { text: "not a reason" }, duration_ms: "42" }],
    });

    expect(trace?.steps[0]?.reason).toBeUndefined();
    expect(trace?.steps[0]?.duration_ms).toBeUndefined();
  });

  it("keeps the retrieved count even when a source has no title", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "retrieve", retrieved: { count: 7, sources: [{ id: "doc-1" }] } }],
    });

    expect(trace?.steps[0]?.retrieved?.count).toBe(7);
    expect(trace?.steps[0]?.retrieved?.sources).toEqual([]);
  });

  it("reads what the reflection concluded", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "reflect",
          verdict: "revise",
          issues: ["too terse"],
          revised_answer: "A better answer.",
        },
      ],
    });

    expect(trace?.steps[0]?.verdict).toBe("revise");
    expect(trace?.steps[0]?.issues).toEqual(["too terse"]);
    expect(trace?.steps[0]?.revised_answer).toBe("A better answer.");
  });

  it("drops a verdict it does not know", () => {
    // A guess about what the model meant would be worse than nothing.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "reflect", verdict: "maybe" }],
    });

    expect(trace?.steps[0]?.verdict).toBeUndefined();
  });

  it("drops an issue that is not a string", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "reflect", verdict: "revise", issues: ["real", 42] }],
    });

    expect(trace?.steps[0]?.issues).toEqual(["real"]);
  });

  it("reads what the re-rank came to", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "rerank",
          model: "rerank-v3.5",
          provider: "arcanode",
          rerank_outcome: "failed",
        },
      ],
    });

    expect(trace?.steps[0]?.kind).toBe("rerank");
    expect(trace?.steps[0]?.rerank_outcome).toBe("failed");
  });

  it("drops an outcome it does not know", () => {
    // A guess about what happened to the records would be worse than nothing.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "rerank", rerank_outcome: "maybe" }],
    });

    expect(trace?.steps[0]?.rerank_outcome).toBeUndefined();
  });

  it("keeps the step that summarised the documents", () => {
    // The summary is a step of the turn in its own right: the reader is told
    // that the documents were read and condensed before the answer was written.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        { kind: "retrieve" },
        { kind: "summarise", model: "qwen3", provider: "local", response_chars: 128 },
        { kind: "answer" },
      ],
    });

    expect(trace?.steps.map((step) => step.kind)).toEqual(["retrieve", "summarise", "answer"]);
    expect(trace?.steps[1]?.model).toBe("qwen3");
    expect(trace?.steps[1]?.response_chars).toBe(128);
  });
});

describe("the filter a step carries", () => {
  it("reads the filter the backend applied", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          filter: {
            text: "Filter.by_property('amount').greater_than(500)",
            clauses: [{ operator: ">", property: "amount", value: 500 }],
          },
        },
      ],
    });

    expect(trace?.steps[0]?.filter?.text).toBe("Filter.by_property('amount').greater_than(500)");
    expect(trace?.steps[0]?.filter?.clauses).toEqual([
      { operator: ">", property: "amount", value: 500 },
    ]);
  });

  it("reads a clause that names no property, for the creation time", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          filter: {
            text: "Filter.by_creation_time().greater_than('2024-01-01')",
            clauses: [{ operator: ">", value: "2024-01-01" }],
          },
        },
      ],
    });

    expect(trace?.steps[0]?.filter?.clauses).toEqual([{ operator: ">", value: "2024-01-01" }]);
  });

  it("drops a filter it cannot read", () => {
    // A filter without its text says nothing about what was asked for.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "retrieve", filter: { clauses: [] } }],
    });

    expect(trace?.steps[0]?.filter).toBeUndefined();
  });

  it("drops a clause of the wrong shape and keeps the rest", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          filter: {
            text: "a filter",
            clauses: [{ operator: 42 }, { operator: "=", property: "name", value: "Acme" }],
          },
        },
      ],
    });

    expect(trace?.steps[0]?.filter?.clauses).toEqual([
      { operator: "=", property: "name", value: "Acme" },
    ]);
  });
});

describe("the shape a step carries", () => {
  it("reads the shape the backend wrote", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "filterOnly",
            sort: { property: "primary_value", direction: "descending" },
            limit: 10,
          },
        },
      ],
    });

    expect(trace?.steps[0]?.shape).toEqual({
      collections: ["Orders"],
      search_type: "filterOnly",
      sort: { property: "primary_value", direction: "descending" },
      limit: 10,
    });
  });

  it("reads the mode the search ran as and the one it was asked for", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "keyword",
            asked_type: "hybrid",
            limit: 20,
            fallback: "unreadable",
          },
        },
      ],
    });

    expect(trace?.steps[0]?.shape?.search_type).toBe("keyword");
    expect(trace?.steps[0]?.shape?.asked_type).toBe("hybrid");
    expect(trace?.steps[0]?.shape?.fallback).toBe("unreadable");
  });

  it("drops a shape without its collections", () => {
    // A shape that names no collection says nothing about what was searched.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "retrieve", shape: { search_type: "keyword", limit: 20 } }],
    });

    expect(trace?.steps[0]?.shape).toBeUndefined();
  });

  it("drops a shape with a mode it does not know", () => {
    // A guess about how the question was asked would be worse than nothing.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: { collections: ["Orders"], search_type: "telepathy", limit: 20 },
        },
      ],
    });

    expect(trace?.steps[0]?.shape).toBeUndefined();
  });

  it("drops a fallback reason it does not know", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "keyword",
            limit: 20,
            fallback: "because",
          },
        },
      ],
    });

    expect(trace?.steps[0]?.shape?.fallback).toBeUndefined();
    expect(trace?.steps[0]?.shape?.collections).toEqual(["Orders"]);
  });

  it("reads the shape each collection was searched in", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "keyword",
            limit: 20,
            collection_shapes: [
              { collection: "Orders", shape: "chunked" },
              { collection: "Invoices", shape: "plain" },
            ],
          },
        },
      ],
    });

    expect(trace?.steps[0]?.shape?.collection_shapes).toEqual([
      { collection: "Orders", shape: "chunked" },
      { collection: "Invoices", shape: "plain" },
    ]);
  });

  it("drops a collection shape it does not know", () => {
    // A guess about how a collection was searched would be worse than nothing.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "keyword",
            limit: 20,
            collection_shapes: [
              { collection: "Orders", shape: "chunked" },
              { collection: "Invoices", shape: "shredded" },
            ],
          },
        },
      ],
    });

    expect(trace?.steps[0]?.shape?.collection_shapes).toEqual([
      { collection: "Orders", shape: "chunked" },
    ]);
  });
});

describe("the aggregation a step carries", () => {
  it("reads the aggregation the backend wrote", () => {
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "aggregate",
          aggregation: {
            collections: ["Orders"],
            metrics: [{ property: "primary_value", metric: "MEAN" }],
            group_by: "status",
            groups: 2,
            count: 17,
          },
        },
      ],
    });

    expect(trace?.steps[0]?.aggregation).toEqual({
      collections: ["Orders"],
      metrics: [{ property: "primary_value", metric: "MEAN" }],
      group_by: "status",
      groups: 2,
      count: 17,
    });
  });

  it("drops a metric it does not know", () => {
    // A guess about what the database computed would be worse than nothing.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "aggregate",
          aggregation: {
            collections: ["Orders"],
            metrics: [{ metric: "AVERAGE" }],
            groups: 1,
            count: 17,
          },
        },
      ],
    });

    expect(trace?.steps[0]?.aggregation).toBeUndefined();
  });

  it("drops an aggregation without its collections", () => {
    // An aggregation that names no collection says nothing about what was
    // computed.
    const trace = decodeTurnTrace({
      version: 1,
      duration_ms: 10,
      steps: [
        {
          kind: "aggregate",
          aggregation: { metrics: [{ metric: "COUNT" }], groups: 1, count: 17 },
        },
      ],
    });

    expect(trace?.steps[0]?.aggregation).toBeUndefined();
  });
});

describe("the walk a turn took", () => {
  it("reads the hops the turn took", () => {
    // A turn that walked the graph runs more than one tool in the general
    // case, and the reader is told how long the path was.
    const trace = decodeTurnTrace({ ...TRACE, hops: 2, budget_hit: false });

    expect(trace?.hops).toBe(2);
    expect(trace?.budget_hit).toBe(false);
  });

  it("drops a hop count of the wrong type", () => {
    // A count that is not a number says nothing about how long the path was.
    const trace = decodeTurnTrace({ ...TRACE, hops: "2" });

    expect(trace?.hops).toBeUndefined();
  });

  it("drops a budget flag of the wrong type", () => {
    const trace = decodeTurnTrace({ ...TRACE, hops: 2, budget_hit: "yes" });

    expect(trace?.budget_hit).toBeUndefined();
    expect(trace?.hops).toBe(2);
  });

  it("says nothing about a walk the turn never took", () => {
    // A turn saved before the walk was recorded carries no count and no flag:
    // a panel that invented them would be describing a turn that never ran.
    const trace = decodeTurnTrace(TRACE);

    expect(trace?.hops).toBeUndefined();
    expect(trace?.budget_hit).toBeUndefined();
  });
});

describe("the rule that decided a hop", () => {
  it("reads the rule the backend recorded", () => {
    // A rule that decided a hop is not the same thing as the router having
    // chosen that tool, and the reader is told which it was.
    const trace = decodeTurnTrace({ ...TRACE, rule_fired: { tool: "query" } });

    expect(trace?.rule_fired).toEqual({ tool: "query" });
  });

  it("drops a rule it cannot read", () => {
    // A rule that names no tool says nothing about which branch was taken.
    const trace = decodeTurnTrace({ ...TRACE, rule_fired: { tool: 42 } });

    expect(trace?.rule_fired).toBeUndefined();
  });

  it("says nothing about a rule for a turn that had none", () => {
    // A turn the router decided carries no rule: a panel that invented one
    // would be describing a decision that never happened.
    const trace = decodeTurnTrace(TRACE);

    expect(trace?.rule_fired).toBeUndefined();
  });
});

describe("the tools that failed", () => {
  it("reads the failures the backend recorded", () => {
    // A tool that failed is a fact about the turn: the reader has to be able
    // to tell a turn that found nothing from a turn whose search broke.
    const trace = decodeTurnTrace({
      ...TRACE,
      tool_failures: [{ tool: "query", error: "the search timed out", recovered: true }],
    });

    expect(trace?.tool_failures).toEqual([
      { tool: "query", error: "the search timed out", recovered: true },
    ]);
  });

  it("reads several failures and keeps them in the order they happened", () => {
    const trace = decodeTurnTrace({
      ...TRACE,
      tool_failures: [
        { tool: "query", error: "the search timed out", recovered: true },
        { tool: "web_search", error: "the web refused", recovered: false },
      ],
    });

    expect(trace?.tool_failures?.map((failure) => failure.tool)).toEqual(["query", "web_search"]);
  });

  it("drops a failure it cannot read and keeps the rest", () => {
    // A failure without a tool, without an error, or without the flag that
    // says whether the turn carried on says nothing a reader can be shown.
    const trace = decodeTurnTrace({
      ...TRACE,
      tool_failures: [
        { tool: "query", error: "the search timed out", recovered: true },
        { tool: 42, error: "boom", recovered: false },
        { tool: "query", recovered: false },
        { tool: "query", error: "boom" },
      ],
    });

    expect(trace?.tool_failures).toEqual([
      { tool: "query", error: "the search timed out", recovered: true },
    ]);
  });

  it("says nothing about failures for a turn that had none", () => {
    // A turn where every tool worked carries no failures: a panel that
    // invented one would be describing a break that never happened.
    const trace = decodeTurnTrace(TRACE);

    expect(trace?.tool_failures).toBeUndefined();
  });

  it("says nothing about failures for a turn that failed none of them", () => {
    // An empty list is no list: the field is left out rather than shown as
    // an empty one.
    const trace = decodeTurnTrace({ ...TRACE, tool_failures: [] });

    expect(trace?.tool_failures).toBeUndefined();
  });
});

describe("the re-run of a turn", () => {
  it("reads the marker that says which turn this one re-runs", () => {
    // A re-run is a second turn: the answer the reader already saw is not
    // rewritten, so the two have to be told apart.
    const trace = decodeTurnTrace({ ...TRACE, rerun_of: { query_id: "q-1", feedback: 0 } });

    expect(trace?.rerun_of).toEqual({ query_id: "q-1", feedback: 0 });
  });

  it("drops a marker that names no turn", () => {
    // A marker without a turn says nothing: it cannot say which answer it is
    // not.
    const trace = decodeTurnTrace({ ...TRACE, rerun_of: { feedback: 1 } });

    expect(trace?.rerun_of).toBeUndefined();
  });

  it("says nothing about a re-run for an ordinary turn", () => {
    const trace = decodeTurnTrace(TRACE);

    expect(trace?.rerun_of).toBeUndefined();
  });
});
