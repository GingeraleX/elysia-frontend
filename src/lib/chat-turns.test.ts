/**
 * chat-turns.test.ts — the turns the reasoning view and the inspector read.
 *
 * The two views were reading the conversation separately, and the collection
 * was where they drifted: the reasoning view saw a turn's streamed frames and
 * the inspector saw only its persisted trace. These tests pin the one
 * collection both now use.
 */
import { describe, expect, it } from "bun:test";
import type { Message } from "@/domain/chat";
import type { Conversation } from "@/components/types";
import { collectTurns, selectedTurn } from "./chat-turns";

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

/** A model-written line, which is the one worth marking as a model's own. */
const modelLine: Message = {
  type: "text",
  id: "m2",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: {
    type: "text",
    metadata: { reasoning: true, source: "model" },
    objects: [{ text: "Weighing the tools" }],
  },
};

const environmentFrame: Message = {
  type: "view_environment",
  id: "m3",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { environment_preview: [], tool_names: [], metadata_keys: [], metadata_values: [] },
};

function conversation(queries: Conversation["queries"]): Conversation {
  return {
    enabled_collections: {},
    id: "c1",
    name: "New Conversation",
    graph: null,
    preset_id: "canonical",
    queries,
    current: "",
    timestamp: new Date(0),
    initialized: true,
    error: false,
  };
}

/** A finished turn, as the store builds it. */
function turn(overrides: Partial<Conversation["queries"][string]> = {}) {
  return {
    id: "q1",
    query: "How much did we sell?",
    messages: [] as Message[],
    finished: true,
    query_start: new Date(0),
    query_end: new Date(1),
    feedback: null,
    NER: null,
    index: 0,
    ...overrides,
  };
}

describe("collecting the turns of a conversation", () => {
  it("puts the turns in the order they happened", () => {
    const collected = collectTurns(
      conversation({
        second: turn({ id: "second", index: 1 }),
        first: turn({ id: "first", index: 0 }),
      }),
    );
    expect(collected.turns.map((entry) => entry.queryId)).toEqual(["first", "second"]);
  });

  it("keeps the trace and the streamed frames side by side", () => {
    // The trace survives a reload and the frames do not, so a turn that has
    // just finished is the only one that has both.
    const collected = collectTurns(
      conversation({
        q1: turn({
          messages: [reasoningLine],
          trace: { version: 1, duration_ms: 40, steps: [{ kind: "route", tool: "query" }] },
        }),
      }),
    );
    expect(collected.turns[0]?.trace?.steps[0]?.tool).toBe("query");
    expect(collected.turns[0]?.entries.map((entry) => entry.entryType)).toEqual(["reasoning"]);
  });

  it("has no trace for a turn that is still running", () => {
    const collected = collectTurns(conversation({ q1: turn({ finished: false }) }));
    expect(collected.turns[0]?.trace).toBeNull();
    expect(collected.isStreaming).toBe(true);
  });

  it("marks a model-written line as model reasoning", () => {
    const collected = collectTurns(conversation({ q1: turn({ messages: [modelLine] }) }));
    expect(collected.hasModelReasoning).toBe(true);
  });

  it("marks model reasoning from the trace when the frames are gone", () => {
    // A reloaded conversation has the trace and nothing else; the badge must
    // still be right.
    const collected = collectTurns(
      conversation({
        q1: turn({
          trace: {
            version: 1,
            duration_ms: 40,
            steps: [{ kind: "answer", thinking_summary: "drafted the answer" }],
          },
        }),
      }),
    );
    expect(collected.hasModelReasoning).toBe(true);
  });

  it("does not mark model reasoning for a trace without any", () => {
    const collected = collectTurns(
      conversation({
        q1: turn({
          trace: { version: 1, duration_ms: 40, steps: [{ kind: "route", tool: "query" }] },
        }),
      }),
    );
    expect(collected.hasModelReasoning).toBe(false);
  });

  it("collects the environment preview as evidence of the turn", () => {
    const collected = collectTurns(
      conversation({ q1: turn({ messages: [reasoningLine, environmentFrame] }) }),
    );
    expect(collected.turns[0]?.entries.map((entry) => entry.entryType)).toEqual([
      "reasoning",
      "view_environment",
    ]);
  });

  it("reports a self-healing error", () => {
    const collected = collectTurns(
      conversation({
        q1: turn({
          messages: [
            {
              type: "self_healing_error",
              id: "m1",
              conversation_id: "c1",
              query_id: "q1",
              user_id: "u1",
              payload: { error_message: "the tool failed", feedback: "" },
            },
          ],
        }),
      }),
    );
    expect(collected.hasSelfHealingErrors).toBe(true);
  });

  it("has no turns for a conversation that has not run yet", () => {
    const collected = collectTurns(conversation({}));
    expect(collected.turns).toEqual([]);
    expect(collected.isStreaming).toBe(false);
  });

  it("has no turns for a conversation that is not there", () => {
    expect(collectTurns(null).turns).toEqual([]);
    expect(collectTurns(undefined).turns).toEqual([]);
  });
});

describe("the turn the panel is showing", () => {
  const turns = collectTurns(
    conversation({
      q1: turn({ id: "q1", index: 0 }),
      q2: turn({ id: "q2", index: 1 }),
    }),
  ).turns;

  it("opens on the newest turn", () => {
    // The newest turn is the one a reader is almost always asking about, and
    // asking for it must not cost a click.
    expect(selectedTurn(turns, null)?.queryId).toBe("q2");
  });

  it("keeps the turn the reader chose", () => {
    expect(selectedTurn(turns, "q1")?.queryId).toBe("q1");
  });

  it("falls back to the newest when the chosen turn is gone", () => {
    // A turn can be deleted, and another conversation can be opened under the
    // panel. Neither may leave it showing nothing.
    expect(selectedTurn(turns, "a-turn-that-is-not-here")?.queryId).toBe("q2");
  });

  it("has nothing to show for a conversation that has not run", () => {
    expect(selectedTurn([], null)).toBeNull();
  });
});
