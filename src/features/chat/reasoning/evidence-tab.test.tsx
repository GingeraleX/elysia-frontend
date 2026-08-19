/**
 * evidence-tab.test.tsx — what a turn rested on.
 *
 * These cases were the trace explainer's, which drew one long column of every
 * fact about a turn. The facts survived the merge; the column did not. What is
 * pinned here is the same contract: everything the backend persisted about the
 * turn's evidence is shown, and nothing is invented for a turn whose trace does
 * not say it.
 *
 * They render to static markup and read the locale keys, which is what the
 * localization context returns without a provider — the question is which
 * label a surface asks for, not what any one language says.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { TurnTrace } from "@enviria/contracts";
import type { ChatTurn } from "@/lib/chat-turns";
import EvidenceTab from "./evidence-tab";

/** A turn carrying the trace under test. */
function render(trace: TurnTrace): string {
  const turn: ChatTurn = { queryId: "q1", index: 0, trace, entries: [] };
  return renderToStaticMarkup(<EvidenceTab turn={turn} />);
}

/** A trace of one step, which is all most of these cases need. */
function traceOf(step: TurnTrace["steps"][number]): TurnTrace {
  return { version: 1, duration_ms: 1200, steps: [step] };
}

describe("the documents a turn retrieved", () => {
  it("names every one of them", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [
        { kind: "route", tool: "query" },
        {
          kind: "retrieve",
          retrieved: { count: 2, sources: [{ title: "Contract A" }, { title: "Contract B" }] },
        },
      ],
    });

    expect(markup).toContain("Contract A");
    expect(markup).toContain("Contract B");
  });
});

describe("the thinking a provider exposed", () => {
  it("shows the answering model's own thinking", () => {
    const markup = render(traceOf({ kind: "answer", thinking_summary: "drafted the answer" }));

    expect(markup).toContain("drafted the answer");
    expect(markup).toContain("chat.traceThinking");
  });

  it("keeps the router's thinking apart from the answering model's", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [
        { kind: "route", tool: "query", thinking_summary: "weighed the tools" },
        { kind: "answer", thinking_summary: "drafted the answer" },
      ],
    });

    expect(markup).toContain("chat.traceRouterThinking");
    expect(markup).toContain("chat.traceThinking");
  });

  it("shows nothing for a turn whose provider exposed none", () => {
    const markup = render(traceOf({ kind: "answer", thinking: "unavailable" }));

    expect(markup).not.toContain("chat.traceThinking");
    expect(markup).not.toContain("chat.traceRouterThinking");
  });
});

describe("the reflection on the answer", () => {
  it("shows what it concluded and what it objected to", () => {
    const markup = render(
      traceOf({ kind: "reflect", verdict: "unsupported", issues: ["no source says so"] }),
    );

    expect(markup).toContain("chat.traceVerdictUnsupported");
    expect(markup).toContain("no source says so");
  });

  it("offers a better answer beside the one that was streamed", () => {
    const markup = render(
      traceOf({
        kind: "reflect",
        verdict: "revise",
        issues: [],
        revised_answer: "A better answer.",
      }),
    );

    expect(markup).toContain("chat.traceRevisedAnswer");
    expect(markup).toContain("A better answer.");
  });

  it("shows no reflection for a turn that was not reflected on", () => {
    const markup = render(traceOf({ kind: "answer", model: "gpt-4o" }));

    expect(markup).not.toContain("chat.traceVerdictOk");
    expect(markup).not.toContain("chat.traceRevisedAnswer");
  });
});

describe("the shape of the search", () => {
  it("shows how the question was asked of the database", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: {
          collections: ["Orders"],
          search_type: "filterOnly",
          sort: { property: "primary_value", direction: "descending" },
          limit: 10,
        },
      }),
    );

    expect(markup).toContain("chat.traceShape");
    expect(markup).toContain("Orders");
    expect(markup).toContain("chat.traceSearchTypeFilterOnly");
    expect(markup).toContain("primary_value");
    expect(markup).toContain("chat.traceSortDescending");
    expect(markup).toContain("10");
  });

  it("shows the mode it was asked for when the search ran another way", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: { collections: ["Orders"], search_type: "keyword", asked_type: "hybrid", limit: 20 },
      }),
    );

    expect(markup).toContain("chat.traceSearchTypeKeyword");
    expect(markup).toContain("chat.traceShapeAskedType");
    expect(markup).toContain("chat.traceSearchTypeHybrid");
  });

  it("shows the shape each collection was searched in", () => {
    // A chunked collection is searched as its chunks, so the answer comes from
    // a passage of a record rather than from the record itself.
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: {
          collections: ["Orders"],
          search_type: "keyword",
          limit: 20,
          collection_shapes: [{ collection: "Orders", shape: "chunked" }],
        },
      }),
    );

    expect(markup).toContain("chat.traceShapeCollectionShape");
    expect(markup).toContain("chat.traceCollectionShapeChunked");
  });

  it("shows the shape of a collection that was searched whole", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: {
          collections: ["Orders"],
          search_type: "keyword",
          limit: 20,
          collection_shapes: [{ collection: "Orders", shape: "plain" }],
        },
      }),
    );

    expect(markup).toContain("chat.traceCollectionShapePlain");
  });

  it("shows no shape of the collections for a search that said none", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: { collections: ["Orders"], search_type: "keyword", limit: 20 },
      }),
    );

    expect(markup).not.toContain("chat.traceShapeCollectionShape");
  });

  it("shows why the model's own search was not used", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        shape: {
          collections: ["Orders"],
          search_type: "keyword",
          limit: 20,
          fallback: "unreadable",
        },
      }),
    );

    expect(markup).toContain("chat.traceShapeFallback");
    expect(markup).toContain("chat.traceShapeFallbackUnreadable");
  });

  it("shows no shape for a turn that searched without one", () => {
    const markup = render(
      traceOf({ kind: "retrieve", retrieved: { count: 1, sources: [{ title: "A record" }] } }),
    );

    expect(markup).not.toContain("chat.traceShape");
  });
});

describe("the aggregation of the turn", () => {
  it("shows what the database computed", () => {
    const markup = render(
      traceOf({
        kind: "aggregate",
        aggregation: {
          collections: ["Orders"],
          metrics: [{ property: "primary_value", metric: "MEAN" }],
          group_by: "status",
          groups: 2,
          count: 17,
        },
      }),
    );

    expect(markup).toContain("chat.traceAggregation");
    expect(markup).toContain("Orders");
    expect(markup).toContain("MEAN");
    expect(markup).toContain("primary_value");
    expect(markup).toContain("chat.traceAggregationGroupBy");
    expect(markup).toContain("status");
    expect(markup).toContain("17");
  });

  it("shows no aggregation for a turn that retrieved instead", () => {
    const markup = render(
      traceOf({ kind: "retrieve", retrieved: { count: 1, sources: [{ title: "A record" }] } }),
    );

    expect(markup).not.toContain("chat.traceAggregation");
  });
});

describe("the strategy of the turn", () => {
  it("says what kind of thing the turn retrieved", () => {
    // "The answer came from a conversation" and "the answer came from a
    // document" are different claims, and only the strategy tells them apart.
    const markup = render(traceOf({ kind: "retrieve", strategy: { strategy: "conversation" } }));

    expect(markup).toContain("chat.traceStrategy");
    expect(markup).toContain("chat.traceStrategyConversation");
  });

  it("says why the model's own strategy was not used", () => {
    const markup = render(
      traceOf({
        kind: "retrieve",
        strategy: { strategy: "document", fallback: "unavailableStrategy" },
      }),
    );

    expect(markup).toContain("chat.traceStrategyFallback");
    expect(markup).toContain("chat.traceStrategyFallbackUnavailableStrategy");
  });

  it("shows the strategy of a turn that computed statistics", () => {
    const markup = render(traceOf({ kind: "aggregate", strategy: { strategy: "aggregate" } }));

    expect(markup).toContain("chat.traceStrategyAggregate");
  });

  it("shows no strategy for a turn that chose none", () => {
    const markup = render(
      traceOf({ kind: "retrieve", retrieved: { count: 1, sources: [{ title: "A record" }] } }),
    );

    expect(markup).not.toContain("chat.traceStrategy");
  });
});

describe("the tools that failed", () => {
  /** A turn whose search broke, which is not a turn that found nothing. */
  function withFailure(recovered: boolean): string {
    return render({
      version: 1,
      duration_ms: 1200,
      steps: [{ kind: "route", tool: "query" }],
      tool_failures: [{ tool: "query", error: "the search timed out", recovered }],
    });
  }

  it("names the tool in the reader's words and quotes what it said", () => {
    const markup = withFailure(true);

    expect(markup).toContain("chat.traceToolFailures");
    expect(markup).toContain("chat.toolQuery");
    expect(markup).not.toContain(">query<");
    expect(markup).toContain("the search timed out");
  });

  it("says that the turn carried on after the failure", () => {
    const markup = withFailure(true);

    expect(markup).toContain("chat.traceToolRecovered");
    expect(markup).not.toContain("chat.traceToolNotRecovered");
  });

  it("says that a failure the turn could not carry on from was not recovered", () => {
    const markup = withFailure(false);

    expect(markup).toContain("chat.traceToolNotRecovered");
    expect(markup).not.toContain("chat.traceToolRecovered");
  });

  it("shows every failure of the turn", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [{ kind: "route", tool: "query" }],
      tool_failures: [
        { tool: "query", error: "the search timed out", recovered: true },
        { tool: "web_search", error: "the web refused", recovered: false },
      ],
    });

    expect(markup).toContain("the search timed out");
    expect(markup).toContain("the web refused");
  });

  it("shows nothing about failures for a turn that had none", () => {
    const markup = render(traceOf({ kind: "route", tool: "query" }));

    expect(markup).not.toContain("chat.traceToolFailures");
    expect(markup).not.toContain("chat.traceToolRecovered");
  });
});

describe("the re-run of a turn", () => {
  it("says which answer this turn replaces, and the rating it carried", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [{ kind: "route", tool: "query" }],
      rerun_of: { query_id: "q-1", feedback: 2 },
    });

    expect(markup).toContain("chat.traceRerunOf");
    expect(markup).toContain("q-1");
    expect(markup).toContain("chat.traceRerunRating");
    expect(markup).toContain("chat.traceRatingSuperpositive");
  });

  it("shows no re-run for an ordinary turn", () => {
    expect(render(traceOf({ kind: "route", tool: "query" }))).not.toContain("chat.traceRerunOf");
  });
});

describe("the records a tool looked at", () => {
  /** A turn whose only evidence is the environment frame it streamed. */
  function renderFrame(payload: Record<string, unknown>): string {
    const turn: ChatTurn = {
      queryId: "q1",
      index: 0,
      trace: null,
      entries: [
        {
          queryId: "q1",
          messageId: "0",
          entryType: "view_environment",
          message: { type: "view_environment", payload } as ChatTurn["entries"][number]["message"],
        },
      ],
    };
    return renderToStaticMarkup(<EvidenceTab turn={turn} />);
  }

  it("says which tool looked, and what it was asked to look at", () => {
    const markup = renderFrame({
      tool_names: ["query", "aggregate"],
      metadata_keys: ["collection", "year"],
      metadata_values: ["contracts", 2024],
      environment_preview: [{ title: "Contract A", year: 2024 }],
    });

    expect(markup).toContain("chat.viewEnvironmentTitle");
    expect(markup).toContain("query, aggregate");
    expect(markup).toContain("collection");
    expect(markup).toContain("contracts");
    expect(markup).toContain("year");
    expect(markup).toContain("Contract A");
  });

  it("says the tool found nothing rather than drawing an empty page", () => {
    // A tool that ran and returned no rows is evidence: the turn looked and
    // there was nothing there. Dropping the section left the page blank, which
    // reads as a broken view rather than as an answer.
    const markup = renderFrame({
      tool_names: ["query"],
      metadata_keys: [],
      environment_preview: [],
    });

    expect(markup).toContain("chat.viewEnvironmentEmpty");
    expect(markup).not.toContain("chat.reasoningNoEvidence");
  });
});
