/**
 * trace-explainer.test.ts — reading a persisted trace as an explanation.
 *
 * The reasoning view used to show only what the socket streamed while the turn
 * was running, so a reloaded conversation had nothing to show and the view
 * read as broken. The trace is what a reader gets instead, and it has to say
 * the same things the live entries said: which tool ran, why, what came back,
 * and whether the answer came from the web.
 */
import { describe, expect, it } from "bun:test";
import type { TurnTrace } from "@enviria/contracts";
import type { Message } from "@/domain/chat";
import {
  explainTurn,
  explainedRerankOutcome,
  filterClauseText,
  hasExplainableTurn,
  STEP_LABELS,
  toolsOf,
  visibleSteps,
} from "./trace-explainer";

function trace(steps: TurnTrace["steps"]): TurnTrace {
  return { version: 1, steps, duration_ms: 1200 };
}

describe("a turn read as an explanation", () => {
  it("says which tool ran and why", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "query", reason: "The question asks about the contracts." },
        { kind: "answer", model: "gpt-4o" },
      ]),
    );
    expect(explained?.tool).toBe("query");
    expect(explained?.reason).toBe("The question asks about the contracts.");
  });

  it("says what came back", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "query" },
        {
          kind: "retrieve",
          retrieved: { count: 2, sources: [{ title: "Contract A" }, { title: "Contract B" }] },
        },
      ]),
    );
    expect(explained?.retrieved?.count).toBe(2);
    expect(explained?.retrieved?.sources.map((source) => source.title)).toEqual([
      "Contract A",
      "Contract B",
    ]);
  });

  it("says when the answer came from the web", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "web_search" }]));
    expect(explained?.fromWeb).toBe(true);
  });

  it("does not claim the web for a turn that searched the tenant's data", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));
    expect(explained?.fromWeb).toBe(false);
  });

  it("says when the web search failed", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "web_search" },
        { kind: "retrieve", note: "the search service did not answer" },
      ]),
    );
    expect(explained?.webFailed).toBe(true);
  });

  it("says when the router had to settle for another tool", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query", fallback: true }]));
    expect(explained?.fallback).toBe(true);
  });

  it("does not claim a fallback that did not happen", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));
    expect(explained?.fallback).toBe(false);
  });

  it("keeps the two models' thinking apart", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "query", thinking_summary: "weighed the tools" },
        { kind: "answer", thinking_summary: "drafted the answer" },
      ]),
    );
    expect(explained?.thinking).toEqual([
      { author: "router", summary: "weighed the tools" },
      { author: "answer", summary: "drafted the answer" },
    ]);
  });

  it("has no thinking when the provider exposed none", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "query", thinking: "unavailable" },
        { kind: "answer", thinking: "unavailable" },
      ]),
    );
    expect(explained?.thinking).toEqual([]);
  });

  it("has no explanation for a turn that is still running", () => {
    expect(explainTurn(null)).toBeNull();
    expect(explainTurn(undefined)).toBeNull();
  });
});

describe("the tools a turn ran", () => {
  it("names the tool the router chose", () => {
    const explained = explainTurn(
      trace([
        { kind: "route", tool: "query" },
        { kind: "retrieve", tool: "query" },
      ]),
    );

    expect(explained?.tools).toEqual(["query"]);
  });

  it("names every source a turn that never routed gathered from", () => {
    // A fan-out runs its branches at once and the router is never asked, so
    // the trace carries no route step. The turn's own steps are then the only
    // thing that says what it did.
    const explained = explainTurn(
      trace([
        { kind: "retrieve", tool: "query" },
        { kind: "retrieve", tool: "silkode" },
      ]),
    );

    expect(explained?.tools).toEqual(["query", "silkode"]);
    expect(explained?.tool).toBeUndefined();
  });

  it("names a tool that ran twice once", () => {
    const explained = explainTurn(
      trace([
        { kind: "retrieve", tool: "query" },
        { kind: "aggregate", tool: "query" },
      ]),
    );

    expect(explained?.tools).toEqual(["query"]);
  });

  it("names no tool for a turn that ran none", () => {
    expect(toolsOf(trace([{ kind: "answer", model: "gpt-4o" }]))).toEqual([]);
    expect(toolsOf(null)).toEqual([]);
  });
});

describe("the reflection on the answer", () => {
  it("says what the reflection concluded", () => {
    const explained = explainTurn(
      trace([{ kind: "reflect", verdict: "unsupported", issues: ["no source says so"] }]),
    );

    expect(explained?.reflection?.verdict).toBe("unsupported");
    expect(explained?.reflection?.issues).toEqual(["no source says so"]);
  });

  it("keeps a better answer beside the answer that was streamed", () => {
    const explained = explainTurn(
      trace([
        { kind: "answer", model: "gpt-4o" },
        { kind: "reflect", verdict: "revise", issues: [], revised_answer: "A better answer." },
      ]),
    );

    expect(explained?.reflection?.revised_answer).toBe("A better answer.");
    // The answer itself is untouched: the reflection is an alternative, never
    // a replacement.
    expect(explained?.steps.find((step) => step.kind === "answer")?.model).toBe("gpt-4o");
  });

  it("has no reflection for a turn that was not reflected on", () => {
    const explained = explainTurn(trace([{ kind: "answer", model: "gpt-4o" }]));

    expect(explained?.reflection).toBeUndefined();
  });

  it("has no reflection when the step carries no verdict", () => {
    // A step without a verdict says the step is there, not the judgement: a
    // panel that guessed would be inventing.
    const explained = explainTurn(trace([{ kind: "reflect" }]));

    expect(explained?.reflection).toBeUndefined();
  });
});

describe("the filter of a turn", () => {
  it("says what the turn asked the database for", () => {
    const explained = explainTurn(
      trace([
        {
          kind: "retrieve",
          filter: {
            text: "Filter.by_property('amount').greater_than(500)",
            clauses: [{ operator: ">", property: "amount", value: 500 }],
          },
        },
      ]),
    );

    expect(explained?.filter?.text).toBe("Filter.by_property('amount').greater_than(500)");
    expect(explained?.filter?.clauses).toEqual([{ operator: ">", property: "amount", value: 500 }]);
  });

  it("has no filter for a turn that searched without one", () => {
    const explained = explainTurn(trace([{ kind: "retrieve" }]));

    expect(explained?.filter).toBeUndefined();
  });
});

describe("the shape of a turn", () => {
  it("says how the question was asked of the database", () => {
    const explained = explainTurn(
      trace([
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "filterOnly",
            sort: { property: "primary_value", direction: "descending" },
            limit: 10,
          },
        },
      ]),
    );

    expect(explained?.shape?.collections).toEqual(["Orders"]);
    expect(explained?.shape?.search_type).toBe("filterOnly");
    expect(explained?.shape?.sort?.direction).toBe("descending");
    expect(explained?.shape?.limit).toBe(10);
  });

  it("says that the search ran in another mode than it was asked for", () => {
    const explained = explainTurn(
      trace([
        {
          kind: "retrieve",
          shape: {
            collections: ["Orders"],
            search_type: "keyword",
            asked_type: "hybrid",
            limit: 20,
          },
        },
      ]),
    );

    expect(explained?.shape?.search_type).toBe("keyword");
    expect(explained?.shape?.asked_type).toBe("hybrid");
  });

  it("has no shape for a turn that searched without one", () => {
    const explained = explainTurn(trace([{ kind: "retrieve" }]));

    expect(explained?.shape).toBeUndefined();
  });
});

describe("the strategy of a turn", () => {
  it("says what kind of thing the turn retrieved", () => {
    const explained = explainTurn(
      trace([{ kind: "retrieve", strategy: { strategy: "conversation" } }]),
    );

    expect(explained?.strategy?.strategy).toBe("conversation");
  });

  it("says why the model's own strategy was not used", () => {
    const explained = explainTurn(
      trace([
        {
          kind: "retrieve",
          strategy: { strategy: "document", fallback: "unavailableStrategy" },
        },
      ]),
    );

    expect(explained?.strategy?.fallback).toBe("unavailableStrategy");
  });

  it("reads the strategy off an aggregation step too", () => {
    // A turn that computed statistics carries its strategy on the aggregation
    // step, not on a retrieval: there were no documents to retrieve.
    const explained = explainTurn(
      trace([{ kind: "aggregate", strategy: { strategy: "aggregate" } }]),
    );

    expect(explained?.strategy?.strategy).toBe("aggregate");
  });

  it("has no strategy for a turn that chose none", () => {
    const explained = explainTurn(trace([{ kind: "retrieve" }]));

    expect(explained?.strategy).toBeUndefined();
  });
});

describe("one clause of the filter", () => {
  it("reads as what it compared", () => {
    expect(filterClauseText({ operator: ">", property: "amount", value: 500 })).toBe(
      "amount > 500",
    );
  });

  it("says when it compared the length of a property", () => {
    expect(filterClauseText({ operator: ">", property: "tags", length: true, value: 2 })).toBe(
      "tags.length > 2",
    );
  });

  it("names the creation time, which is not a property", () => {
    expect(filterClauseText({ operator: ">", value: "2024-01-01" })).toBe(
      "creationTime > 2024-01-01",
    );
  });

  it("reads a text value as it was written", () => {
    expect(filterClauseText({ operator: "=", property: "name", value: "Acme" })).toBe(
      "name = Acme",
    );
  });

  it("reads a list value as its elements", () => {
    expect(
      filterClauseText({ operator: "CONTAINS_ANY", property: "tags", value: ["a", "b"] }),
    ).toBe("tags CONTAINS_ANY [a, b]");
  });

  it("reads a clause that compared nothing", () => {
    // A clause with no value is not a comparison the reader can read, but it is
    // still a fact about the filter, so it is shown rather than dropped.
    expect(filterClauseText({ operator: "IS_NULL", property: "name" })).toBe("name IS_NULL");
  });
});

describe("the steps a reader is shown", () => {
  it("leaves out the bookkeeping of naming the conversation", () => {
    const steps = visibleSteps([
      { kind: "route", tool: "query" },
      { kind: "retrieve" },
      { kind: "answer" },
      { kind: "title" },
    ]);
    expect(steps.map((step) => step.kind)).toEqual(["route", "retrieve", "answer"]);
  });
});

describe("the summary of a turn", () => {
  it("names the step that summarised the documents", () => {
    // A step of a kind the reader cannot name renders as an empty row, so the
    // label of the summarise step is part of the step being readable.
    expect(STEP_LABELS.summarise).toBe("chat.traceStepSummarise");
  });

  it("keeps the step of the summary visible to the reader", () => {
    // The documents were read and condensed before the answer was written: that
    // is an event of the turn, not bookkeeping.
    const steps = visibleSteps([
      { kind: "retrieve" },
      { kind: "summarise", model: "qwen3" },
      { kind: "answer" },
    ]);
    expect(steps.map((step) => step.kind)).toEqual(["retrieve", "summarise", "answer"]);
  });
});

describe("the re-rank of a turn", () => {
  it("says why a re-ranker that could not run did not run", () => {
    // The records kept their hybrid order, exactly as they would have if no
    // re-ranker had ever been asked for: the reason is the only thing that
    // tells the two apart.
    expect(explainedRerankOutcome({ kind: "rerank", rerank_outcome: "no-endpoint" })).toBe(
      "no-endpoint",
    );
    expect(explainedRerankOutcome({ kind: "rerank", rerank_outcome: "no-credential" })).toBe(
      "no-credential",
    );
    expect(explainedRerankOutcome({ kind: "rerank", rerank_outcome: "failed" })).toBe("failed");
  });

  it("says nothing about a re-rank that did its work", () => {
    // The model and the duration already say it ran.
    expect(explainedRerankOutcome({ kind: "rerank", rerank_outcome: "applied" })).toBeUndefined();
    // And one that was never asked for is a setting, not an event.
    expect(explainedRerankOutcome({ kind: "rerank", rerank_outcome: "off" })).toBeUndefined();
    expect(explainedRerankOutcome({ kind: "answer" })).toBeUndefined();
  });

  it("leaves a turn that never re-ranked without a step", () => {
    const steps = visibleSteps([
      { kind: "route", tool: "query" },
      { kind: "rerank", rerank_outcome: "off" },
      { kind: "answer" },
    ]);
    expect(steps.map((step) => step.kind)).toEqual(["route", "answer"]);
  });

  it("keeps the step of a re-ranker that ran", () => {
    const steps = visibleSteps([
      { kind: "rerank", model: "rerank-v3.5", rerank_outcome: "applied" },
    ]);
    expect(steps.map((step) => step.kind)).toEqual(["rerank"]);
  });
});

describe("whether a conversation has anything to explain", () => {
  /** A reasoning line, the way the backend streams it. */
  const reasoningLine: Message = {
    type: "text",
    id: "m1",
    conversation_id: "c1",
    query_id: "q1",
    user_id: "u1",
    payload: {
      type: "text",
      metadata: { reasoning: true },
      objects: [{ text: "Searching documents" }],
    },
  };

  it("is yes for a turn that streamed its reasoning", () => {
    expect(hasExplainableTurn({ q1: { messages: [reasoningLine] } })).toBe(true);
  });

  it("is yes for a turn that only has a persisted trace", () => {
    // This is the case that made the view read as broken: a conversation read
    // back from the server has the trace and nothing else.
    expect(
      hasExplainableTurn({
        q1: { messages: [], trace: { version: 1, duration_ms: 10, steps: [{ kind: "route" }] } },
      }),
    ).toBe(true);
  });

  it("is no for a conversation with neither", () => {
    expect(hasExplainableTurn({ q1: { messages: [], trace: null } })).toBe(false);
    expect(hasExplainableTurn({})).toBe(false);
  });
});

describe("the walk of a turn", () => {
  it("says how many hops the turn took", () => {
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      hops: 2,
    });

    expect(explained?.hops).toBe(2);
  });

  it("says when the hop budget ended the turn", () => {
    // A turn the budget cut short is a different thing from a turn that chose
    // to stop, and only the flag tells them apart.
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      hops: 5,
      budget_hit: true,
    });

    expect(explained?.budgetHit).toBe(true);
  });

  it("does not claim the budget ended a turn that finished", () => {
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      hops: 2,
      budget_hit: false,
    });

    expect(explained?.budgetHit).toBe(false);
  });

  it("says nothing about a walk the turn never took", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));

    expect(explained?.hops).toBeUndefined();
    expect(explained?.budgetHit).toBeUndefined();
  });
});

describe("the rule that decided a hop", () => {
  it("says which rule took the turn", () => {
    // A branch the rule took is not a branch the router chose, and the reader
    // is told which one it was.
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      rule_fired: { tool: "query" },
    });

    expect(explained?.ruleFired).toEqual({ tool: "query" });
  });

  it("says nothing about a rule for a turn the router decided", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));

    expect(explained?.ruleFired).toBeUndefined();
  });
});

describe("the tools that failed", () => {
  it("says which tools failed and whether the turn carried on", () => {
    // A failure the walk recovered from and a failure that ended the turn are
    // two different things for the reader, and only the flag tells them
    // apart.
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      tool_failures: [
        { tool: "query", error: "the search timed out", recovered: true },
        { tool: "web_search", error: "the web refused", recovered: false },
      ],
    });

    expect(explained?.toolFailures).toHaveLength(2);
    expect(explained?.toolFailures?.[0]?.tool).toBe("query");
    expect(explained?.toolFailures?.[0]?.error).toBe("the search timed out");
    expect(explained?.toolFailures?.[0]?.recovered).toBe(true);
    expect(explained?.toolFailures?.[1]?.recovered).toBe(false);
  });

  it("says nothing about failures for a turn that had none", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));

    expect(explained?.toolFailures).toBeUndefined();
  });
});

describe("the re-run of a turn", () => {
  it("says which turn it re-runs and with what rating", () => {
    // The two runs are told apart by the marker: an answer the reader already
    // saw and the answer that replaced it in the record.
    const explained = explainTurn({
      version: 1,
      steps: [{ kind: "route", tool: "query" }],
      duration_ms: 1200,
      rerun_of: { query_id: "q-1", feedback: 1 },
    });

    expect(explained?.rerunOf).toEqual({ query_id: "q-1", feedback: 1 });
  });

  it("says nothing about a re-run for an ordinary turn", () => {
    const explained = explainTurn(trace([{ kind: "route", tool: "query" }]));

    expect(explained?.rerunOf).toBeUndefined();
  });
});
