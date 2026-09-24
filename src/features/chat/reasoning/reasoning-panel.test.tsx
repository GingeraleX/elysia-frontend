/**
 * reasoning-panel.test.tsx — one panel, one turn, nothing said twice.
 *
 * The reasoning view and the inspector were two views of the same turn, and
 * between them they said several things twice: the sources, the steps and
 * their durations, the turn's own number, and the raw audit — which two
 * components fetched independently. These cases pin the merge: each fact has
 * one home, the technical pages are the owner's alone, and the records a turn
 * streamed survive the moment its trace lands.
 *
 * They render to static markup and read the locale keys, which is what the
 * localization context returns without a provider. That is deliberate: the
 * question here is which label a surface asks for, not what any one language
 * says — the bundles are checked for that separately.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { TurnTrace } from "@enviria/contracts";
import { TOOL_NAMES } from "@enviria/contracts";
import type { Message } from "@/domain/chat";
import type { ChatTurn, ConversationTurns } from "@/lib/chat-turns";
import { TOOL_LABELS, TOOL_PLAIN_LABELS } from "@/lib/tool-explainer";
import EvidenceTab from "./evidence-tab";
import OverviewTab from "./overview-tab";
import ReasoningPanel from "./reasoning-panel";
import TabStrip from "./tab-strip";
import TurnRail from "./turn-rail";

/** A finished turn that searched the tenant's own documents. */
const TRACE: TurnTrace = {
  version: 1,
  duration_ms: 1200,
  steps: [
    {
      kind: "route",
      tool: "query",
      reason: "The question asks about contracts.",
      duration_ms: 120,
    },
    {
      kind: "retrieve",
      duration_ms: 340,
      retrieved: { count: 2, sources: [{ title: "Contract A" }, { title: "Contract B" }] },
    },
    {
      kind: "answer",
      model: "gpt-4o",
      duration_ms: 900,
      prompt_chars: 4200,
      response_chars: 310,
      prompt_sections: [
        { name: "instruction", chars: 900 },
        { name: "context", chars: 3200 },
      ],
    },
  ],
};

/**
 * A turn that gathered from the documents and the ERP at once.
 *
 * A fan-out never asks the router, so it records no route step: the two
 * retrieval steps are the only thing that says what the turn did.
 */
const FANOUT_TRACE: TurnTrace = {
  version: 1,
  duration_ms: 900,
  steps: [
    { kind: "retrieve", tool: "query", duration_ms: 300 },
    { kind: "retrieve", tool: "silkode", duration_ms: 500 },
    { kind: "answer", model: "gpt-4o", duration_ms: 100 },
  ],
};

/** The records the tool returned, streamed once and never persisted. */
const environmentFrame: Message = {
  type: "view_environment",
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: {
    environment_preview: [{ customer: "Acme", total: 12 }],
    tool_names: ["query"],
    metadata_keys: [],
    metadata_values: [],
  },
};

/** A turn, as the collector hands it over. */
function turn(overrides: Partial<ChatTurn> = {}): ChatTurn {
  return { queryId: "q1", index: 0, trace: TRACE, entries: [], ...overrides };
}

/** Everything the panel reads out of a conversation. */
function collected(turns: ChatTurn[]): ConversationTurns {
  return {
    turns,
    hasSelfHealingErrors: false,
    hasModelReasoning: false,
    isStreaming: false,
  };
}

/** How many times a run of markup appears in another. */
function occurrences(markup: string, needle: string): number {
  return markup.split(needle).length - 1;
}

function render(turns: ChatTurn[], isOwner = true): string {
  return renderToStaticMarkup(
    <ReasoningPanel conversation={collected(turns)} flowTurns={[]} isOwner={isOwner} />,
  );
}

describe("the pages the panel offers", () => {
  it("offers the owner the technical pages, in order", () => {
    const markup = renderToStaticMarkup(
      <TabStrip tabs={["flow", "overview", "evidence", "timing", "prompts"]} active="flow" />,
    );

    expect(markup.indexOf("chat.reasoningFlow")).toBeLessThan(
      markup.indexOf("chat.reasoningOverview"),
    );
    expect(markup.indexOf("chat.reasoningOverview")).toBeLessThan(
      markup.indexOf("chat.reasoningEvidence"),
    );
    expect(markup).toContain("chat.reasoningTiming");
    expect(markup).toContain("chat.reasoningPrompts");
  });

  it("offers a reader who is not the owner no technical page", () => {
    const markup = render([turn()], false);

    expect(markup).not.toContain("chat.reasoningTiming");
    expect(markup).not.toContain("chat.reasoningPrompts");
  });

  it("offers the owner both of them", () => {
    const markup = render([turn()]);

    expect(markup).toContain("chat.reasoningTiming");
    expect(markup).toContain("chat.reasoningPrompts");
  });
});

describe("the turn rail", () => {
  it("lists every turn of the conversation", () => {
    const markup = renderToStaticMarkup(
      <TurnRail turns={[turn(), turn({ queryId: "q2", index: 1 })]} selectedQueryId="q2" />,
    );

    expect(markup).toContain('data-turn="q1"');
    expect(markup).toContain('data-turn="q2"');
  });

  it("marks the turn the panel is showing", () => {
    const markup = renderToStaticMarkup(
      <TurnRail turns={[turn(), turn({ queryId: "q2", index: 1 })]} selectedQueryId="q2" />,
    );

    expect(occurrences(markup, 'aria-pressed="true"')).toBe(1);
  });

  it("names the tool of a turn in the reader's own words", () => {
    // The rail is how a reader tells two turns apart before opening either, so
    // it says "Document search" rather than printing `query`.
    const markup = renderToStaticMarkup(<TurnRail turns={[turn()]} selectedQueryId="q1" />);

    expect(markup).toContain("chat.toolQuery");
    expect(markup).not.toContain(">query<");
  });

  it("names every source a turn gathered from at once", () => {
    // A fan-out ran the documents and the ERP together. Naming only one of
    // them would tell the reader half of what the turn did, and an unnamed
    // turn tells them nothing at all.
    const markup = renderToStaticMarkup(
      <TurnRail turns={[turn({ trace: FANOUT_TRACE })]} selectedQueryId="q1" />,
    );

    expect(markup).toContain("chat.toolQuery");
    expect(markup).toContain("chat.toolSilkode");
  });
});

describe("the turn the panel is showing", () => {
  it("opens on the newest turn", () => {
    const markup = render([turn(), turn({ queryId: "q2", index: 1, trace: null })]);

    expect(markup).toContain("chat.reasoningNoTrace");
  });

  it("says the turn's number once", () => {
    // The number used to be printed by the trace explainer and again by the
    // waterfall, so one turn was announced twice on one screen.
    expect(occurrences(render([turn()]), "chat.traceTurn")).toBe(1);
  });

  it("says how long the turn took once", () => {
    expect(occurrences(render([turn()]), "1.2 s")).toBe(1);
  });

  it("says when there is no turn to explain", () => {
    expect(render([])).toContain("chat.reasoningNoTurn");
  });
});

describe("the overview a non-technical reader lands on", () => {
  it("names the tool in plain words rather than by its identifier", () => {
    const markup = renderToStaticMarkup(<OverviewTab turn={turn()} />);

    expect(markup).toContain("chat.toolQuery");
    expect(markup).toContain("chat.toolQueryPlain");
    expect(markup).not.toContain(">query<");
  });

  it("gives every tool the router can pick a sentence of its own", () => {
    for (const tool of TOOL_NAMES) {
      const markup = renderToStaticMarkup(
        <OverviewTab
          turn={turn({ trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool }] } })}
        />,
      );
      expect(markup).toContain(TOOL_LABELS[tool]);
      expect(markup).toContain(TOOL_PLAIN_LABELS[tool]);
      expect(markup).not.toContain(`>${tool}<`);
    }
  });

  it("admits a tool this build cannot name, and says which one it was", () => {
    const markup = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "a_new_tool" }] },
        })}
      />,
    );

    expect(markup).toContain("chat.toolUnknownPlain");
    expect(markup).toContain("a_new_tool");
  });

  it("names every source a turn that never routed gathered from", () => {
    // A fan-out asks no router, so it records no route step. The overview
    // used to say it did not know the tool and nothing else, which was false:
    // the turn's own steps say exactly which sources it read.
    const markup = renderToStaticMarkup(<OverviewTab turn={turn({ trace: FANOUT_TRACE })} />);

    expect(markup).toContain("chat.toolQuery");
    expect(markup).toContain("chat.toolSilkode");
    expect(markup).toContain("chat.toolQueryPlain");
    expect(markup).toContain("chat.toolSilkodePlain");
    expect(markup).not.toContain("chat.toolUnknownPlain");
  });

  it("shows the backend's own reason and invents none", () => {
    const withReason = renderToStaticMarkup(<OverviewTab turn={turn()} />);
    const withoutReason = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "query" }] },
        })}
      />,
    );

    expect(withReason).toContain("The question asks about contracts.");
    expect(withoutReason).not.toContain("chat.traceWhy");
  });

  it("names the tool a rule fired in plain words too", () => {
    const markup = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: {
            version: 1,
            duration_ms: 5,
            steps: [{ kind: "route", tool: "query" }],
            rule_fired: { tool: "web_search" },
          },
        })}
      />,
    );

    expect(markup).toContain("chat.traceRuleFired");
    expect(markup).toContain("chat.toolWebSearch");
    expect(markup).not.toContain("web_search");
  });

  it("does not repeat the web sentence as a chip beside it", () => {
    // "Searched the live internet, not your own documents" already says where
    // the answer came from; a "From the web" badge beside it says it twice.
    const markup = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "web_search" }] },
        })}
      />,
    );

    expect(markup).toContain("chat.toolWebSearchPlain");
    expect(markup).not.toContain("chat.traceFromWeb");
  });

  it("counts what the turn did in steps, not in hops", () => {
    // "Hops 1" is the vocabulary of the graph, on the one page written for a
    // reader who does not know there is a graph. It is also the chip almost
    // every turn carries, so it was the most-read jargon in the panel.
    const one = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "query" }], hops: 1 },
        })}
      />,
    );
    const many = renderToStaticMarkup(
      <OverviewTab
        turn={turn({
          trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "query" }], hops: 3 },
        })}
      />,
    );

    expect(one).toContain("chat.traceHops_one");
    expect(one).not.toContain("chat.traceHops_other");
    expect(many).toContain("chat.traceHops_other");
    // The bare label is gone: a count concatenated after a noun is a word order
    // only some languages use, so the number belongs inside the sentence. The
    // bundles are checked for the placeholder separately — without a provider
    // the context returns the key and drops the params, so markup cannot see it.
    expect(one).not.toContain("chat.traceHops<");
  });

  it("says the turn is still running rather than inventing an explanation", () => {
    expect(renderToStaticMarkup(<OverviewTab turn={turn({ trace: null })} />)).toContain(
      "chat.reasoningNoTrace",
    );
  });
});

describe("the evidence of a turn", () => {
  function renderEvidence(one: ChatTurn): string {
    return renderToStaticMarkup(<EvidenceTab turn={one} />);
  }

  it("lists the retrieved documents once", () => {
    const markup = renderEvidence(turn());

    expect(occurrences(markup, "Contract A")).toBe(1);
    expect(occurrences(markup, "chat.traceSources")).toBe(1);
  });

  it("keeps the records the turn streamed after its trace lands", () => {
    // The either/or this replaced dropped them the moment the turn finished:
    // the trace arrived and the records the answer rested on vanished.
    const markup = renderEvidence(
      turn({
        entries: [
          {
            queryId: "q1",
            messageId: "0",
            message: environmentFrame,
            entryType: "view_environment",
          },
        ],
      }),
    );

    expect(markup).toContain("Contract A");
    expect(markup).toContain("chat.viewEnvironmentTitle");
    expect(markup).toContain("Acme");
  });

  it("keeps a self-healing report beside the trace", () => {
    const report: Message = {
      type: "self_healing_error",
      id: "m2",
      conversation_id: "c1",
      query_id: "q1",
      user_id: "u1",
      payload: { error_message: "the tool failed", feedback: "Retried with a wider filter." },
    };
    const markup = renderEvidence(
      turn({
        entries: [{ queryId: "q1", messageId: "1", message: report, entryType: "self_healing" }],
      }),
    );

    expect(markup).toContain("chat.selfHealingDetails");
  });

  it("says when the turn gathered nothing", () => {
    const markup = renderEvidence(
      turn({
        trace: { version: 1, duration_ms: 5, steps: [{ kind: "route", tool: "text_response" }] },
      }),
    );

    expect(markup).toContain("chat.reasoningNoEvidence");
  });

  it("leaves the steps and their durations to the timing page", () => {
    // The chips the trace explainer used to draw said what the waterfall says,
    // in less detail, on a page a non-technical reader was reading.
    const markup = renderEvidence(turn());

    expect(markup).not.toContain("chat.traceSteps");
    expect(markup).not.toContain("0.34 s");
  });
});
