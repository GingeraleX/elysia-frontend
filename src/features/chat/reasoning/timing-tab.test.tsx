/**
 * timing-tab.test.tsx — where a turn's time went.
 *
 * The owner's page, and the only place a step's duration is printed. The
 * waterfall used to be drawn twice — once as chips in the reasoning column and
 * once here — so these cases pin both halves of that: every visible step is
 * measured, and the turn's own number and total belong to the panel header
 * rather than to this page.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { TurnTrace } from "@enviria/contracts";
import type { ChatTurn } from "@/lib/chat-turns";
import TimingTab from "./timing-tab";

/** A finished turn that searched the tenant's own documents. */
const TRACE: TurnTrace = {
  version: 1,
  duration_ms: 1200,
  steps: [
    { kind: "route", tool: "query", duration_ms: 120 },
    { kind: "retrieve", duration_ms: 340 },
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

function render(trace: TurnTrace | null): string {
  const turn: ChatTurn = { queryId: "q1", index: 0, trace, entries: [] };
  return renderToStaticMarkup(<TimingTab turn={turn} />);
}

describe("the waterfall of a turn", () => {
  it("measures every step the reader is shown", () => {
    const markup = render(TRACE);

    expect(markup).toContain("chat.traceStepRoute");
    expect(markup).toContain("chat.traceStepRetrieve");
    expect(markup).toContain("chat.traceStepAnswer");
    // Seconds, not the milliseconds the trace stores: the reader is looking for
    // the slow step, not decoding a unit.
    expect(markup).toContain("0.12 s");
    expect(markup).toContain("0.34 s");
    expect(markup).toContain("0.9 s");
  });

  it("leaves out the bookkeeping of naming the conversation", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [{ kind: "route", tool: "query" }, { kind: "title" }],
    });

    expect(markup).not.toContain("chat.traceStepTitle");
  });

  it("says the turn's own number and total nowhere", () => {
    // The header says both, once, for every page. Printing them here as well
    // announced one turn twice on one screen.
    const markup = render(TRACE);

    expect(markup).not.toContain("chat.traceTurn");
    expect(markup).not.toContain("1.2 s");
  });

  it("says when the turn is still running", () => {
    expect(render(null)).toContain("chat.reasoningNoTrace");
  });

  it("says when there is no turn to measure", () => {
    expect(renderToStaticMarkup(<TimingTab turn={null} />)).toContain("chat.reasoningNoTurn");
  });
});

describe("the anatomy of the prompt", () => {
  it("shows how big the prompt and the answer were", () => {
    const markup = render(TRACE);

    expect(markup).toContain("chat.reasoningPromptChars");
    expect(markup).toContain("4200");
    expect(markup).toContain("chat.reasoningResponseChars");
    expect(markup).toContain("310");
  });

  it("names each part of the prompt in the reader's language", () => {
    const markup = render(TRACE);

    expect(markup).toContain("chat.reasoningAnatomy");
    expect(markup).toContain("chat.reasoningSectionInstruction");
    expect(markup).toContain("chat.reasoningSectionContext");
  });

  it("names the summary among the sections of the prompt", () => {
    // The summary is a section of its own, so the anatomy has to name it — a
    // bar labelled with the raw word is read in English by every other reader.
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [
        {
          kind: "answer",
          model: "gpt-4o",
          prompt_sections: [
            { name: "context", chars: 3200 },
            { name: "summary", chars: 400 },
          ],
        },
      ],
    });

    expect(markup).toContain("chat.reasoningSectionSummary");
  });

  it("keeps a section this build does not know rather than dropping it", () => {
    const markup = render({
      version: 1,
      duration_ms: 1200,
      steps: [{ kind: "answer", prompt_sections: [{ name: "a_new_section", chars: 120 }] }],
    });

    expect(markup).toContain("a_new_section");
    expect(markup).toContain("120");
  });

  it("shows no anatomy for a turn that recorded none", () => {
    const markup = render({
      version: 1,
      duration_ms: 10,
      steps: [{ kind: "route", tool: "query" }],
    });

    expect(markup).not.toContain("chat.reasoningAnatomy");
    expect(markup).not.toContain("chat.reasoningPromptChars");
  });
});
