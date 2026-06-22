/**
 * rebuild.test.ts — replaying a persisted conversation.
 *
 * The role-format conversion is the risky part: it invents message ids, so a
 * reloaded transcript looks different from the live one by design, and the only
 * thing that must survive is the *query id* — the flow snapshot is attached by
 * query id, and a mismatch draws an empty canvas without reporting an error.
 */

import { describe, expect, it } from "bun:test";
import { type Message, type RebuildEntry, type UserPromptPayload } from "@/domain/chat";
import type { EdgePayload, GraphPayload } from "@enviria/contracts";
import { at, entry } from "@/lib/narrow";
import {
  flowByQuery,
  isRoleFormat,
  lastFlow,
  normaliseRebuild,
  rebuildQueries,
  replaySteps,
  replayedConversation,
  userTurns,
} from "./rebuild";

const graph: GraphPayload = { nodes: {}, edges: [] };
const edge: EdgePayload = { from: "a", to: "b", reasoning: "", tree_index: 0, reset_tree: false };

const roleTurn = (role: string, content: string, queryId?: string): RebuildEntry => ({
  role,
  content,
  query_id: queryId,
});

const typed = (type: Message["type"], overrides: Partial<Message> = {}): Message => ({
  type,
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { prompt: "why?" } satisfies UserPromptPayload,
  ...overrides,
});

describe("isRoleFormat", () => {
  it("recognises the persisted role shape", () => {
    expect(isRoleFormat([roleTurn("user", "hi")])).toBe(true);
  });

  it("recognises the message shape", () => {
    expect(isRoleFormat([typed("user_prompt")])).toBe(false);
  });

  it("treats an empty transcript as the message shape, not the role one", () => {
    // Both readings are empty; the message shape is the pass-through, so nothing
    // is invented.
    expect(isRoleFormat([])).toBe(false);
  });
});

describe("normaliseRebuild", () => {
  it("turns a user turn into a prompt message that keeps the query id", () => {
    const messages = normaliseRebuild([roleTurn("user", "why?", "q1")], "c1", "u1");
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      type: "user_prompt",
      conversation_id: "c1",
      query_id: "q1",
      user_id: "u1",
      payload: { prompt: "why?" },
    });
  });

  it("turns an assistant turn into an answer plus a completed marker", () => {
    // Two messages, because the feedback buttons and the reasoning pulse key off
    // the marker rather than off the answer.
    const messages = normaliseRebuild([roleTurn("assistant", "because", "q1")], "c1", "u1");
    expect(messages.map((m) => m.type)).toEqual(["text", "completed"]);
    expect(messages.every((m) => m.query_id === "q1")).toBe(true);
  });

  it("gives both halves of an assistant turn the same query id, so the flow finds them", () => {
    const messages = normaliseRebuild([roleTurn("assistant", "a", "q7")], "c1", "u1");
    expect(new Set(messages.map((m) => m.query_id))).toEqual(new Set(["q7"]));
  });

  it("invents a query id only when the turn has none, and shares it", () => {
    const messages = normaliseRebuild([roleTurn("assistant", "a")], "c1", "u1");
    expect(at(messages).query_id).toBeTruthy();
    expect(at(messages).query_id).toBe(at(messages, 1).query_id);
  });

  it("keeps the turn order", () => {
    const messages = normaliseRebuild(
      [roleTurn("user", "q1", "a"), roleTurn("assistant", "a1", "a"), roleTurn("user", "q2", "b")],
      "c1",
      "u1",
    );
    // Two turns, four messages: the assistant turn contributes an answer and a
    // completed marker, both under its own query id.
    expect(messages.map((m) => m.query_id)).toEqual(["a", "a", "a", "b"]);
  });

  it("passes an already-normalised transcript through unchanged", () => {
    const existing = [typed("user_prompt")];
    expect(normaliseRebuild(existing, "c1", "u1")).toBe(existing);
  });

  it("skips a role it does not know rather than guessing", () => {
    expect(normaliseRebuild([{ role: "system", content: "x" }], "c1", "u1")).toEqual([]);
  });

  it("defaults empty content to an empty string", () => {
    const messages = normaliseRebuild([{ role: "user" }], "c1", "u1");
    expect((at(messages).payload as UserPromptPayload).prompt).toBe("");
  });
});

describe("flowByQuery", () => {
  it("keeps the snapshot of each assistant turn, by query id", () => {
    const flows = flowByQuery([
      { role: "user", content: "q", query_id: "q1" },
      { role: "assistant", content: "a", query_id: "q1", graph, edges: [edge], preset_id: "tax" },
    ]);
    expect(flows.get("q1")).toEqual({ graph, edges: [edge], preset_id: "tax" });
  });

  it("ignores user turns, which never carry a snapshot", () => {
    expect(flowByQuery([{ role: "user", content: "q", query_id: "q1", graph }]).size).toBe(0);
  });

  it("ignores a turn with no query id, since there is nothing to attach it to", () => {
    expect(flowByQuery([{ role: "assistant", content: "a", graph }]).size).toBe(0);
  });

  it("keeps the trace the turn persisted", () => {
    // The trace is what makes a turn explainable after a reload, so it is read
    // from the same entry as the flow rather than from a second pass.
    const flows = flowByQuery([
      {
        role: "assistant",
        content: "a",
        query_id: "q1",
        trace: { version: 1, duration_ms: 10, steps: [{ kind: "route", tool: "query" }] },
      },
    ]);
    expect(flows.get("q1")?.trace?.steps[0]?.tool).toBe("query");
  });

  it("leaves a turn without a trace alone", () => {
    // A conversation saved before the trace existed: not an error, just no
    // trace to offer.
    const flows = flowByQuery([{ role: "assistant", content: "a", query_id: "q1" }]);
    expect(flows.get("q1")?.trace).toBeUndefined();
  });
});

describe("lastFlow", () => {
  it("is the newest turn that routed", () => {
    const flows = flowByQuery([
      { role: "assistant", content: "a", query_id: "q1", graph, preset_id: "first" },
      {
        role: "assistant",
        content: "b",
        query_id: "q2",
        graph: { nodes: {}, edges: [] },
        preset_id: "second",
      },
    ]);
    expect(lastFlow(flows)).toEqual({ graph: { nodes: {}, edges: [] }, presetId: "second" });
  });

  it("keeps the previous graph and preset when a later turn has neither", () => {
    // A turn that did not route must not clear what an earlier one drew, and must
    // not reset the preset to canonical.
    const flows = flowByQuery([
      { role: "assistant", content: "a", query_id: "q1", graph, preset_id: "tax" },
      { role: "assistant", content: "b", query_id: "q2" },
    ]);
    expect(lastFlow(flows)).toEqual({ graph, presetId: "tax" });
  });

  it("falls back to canonical with no snapshot at all", () => {
    expect(lastFlow(new Map())).toEqual({ graph: null, presetId: "canonical" });
  });
});

describe("userTurns", () => {
  it("keeps prompts and drops everything else", () => {
    const messages = [
      typed("user_prompt", { query_id: "a" }),
      typed("text", { query_id: "a" }),
      typed("completed", { query_id: "a" }),
    ];
    expect(userTurns(messages).map((m) => m.query_id)).toEqual(["a"]);
  });

  it("drops a prompt whose payload has no prompt text", () => {
    // A frame typed `user_prompt` can still carry a text payload; the filter is
    // on the payload, not on the type alone.
    const broken = typed("user_prompt", { payload: { text: "not a prompt" } });
    expect(userTurns([broken])).toEqual([]);
  });
});

describe("rebuildQueries", () => {
  const messages = normaliseRebuild(
    [
      { role: "user", content: "first", query_id: "q1" },
      { role: "assistant", content: "a1", query_id: "q1", graph },
      { role: "user", content: "second", query_id: "q2" },
      { role: "assistant", content: "a2", query_id: "q2", edges: [edge] },
    ],
    "c1",
    "u1",
  );

  it("indexes the turns in replay order", () => {
    // Not from the store's counter: a replayed conversation is built while it is
    // still absent from the list, so every lookup would answer zero.
    const queries = rebuildQueries(messages, flowByQuery([]), "c1", "u1");
    expect(entry(queries, "q1").index).toBe(0);
    expect(entry(queries, "q2").index).toBe(1);
  });

  it("attaches each turn's flow snapshot", () => {
    const queries = rebuildQueries(
      messages,
      flowByQuery([
        { role: "assistant", content: "a1", query_id: "q1", graph },
        { role: "assistant", content: "a2", query_id: "q2", edges: [edge] },
      ]),
      "c1",
      "u1",
    );
    expect(entry(queries, "q1").graph).toBe(graph);
    expect(entry(queries, "q2").edges).toEqual([edge]);
  });

  it("defaults the flow to an empty picture, not to undefined", () => {
    // The renderer reads `edges` directly; undefined would crash it.
    const queries = rebuildQueries(messages, new Map(), "c1", "u1");
    expect(entry(queries, "q1").graph).toBeNull();
    expect(entry(queries, "q1").edges).toEqual([]);
  });

  it("keeps the prompt text on the turn", () => {
    const queries = rebuildQueries(messages, new Map(), "c1", "u1");
    expect(entry(queries, "q1").query).toBe("first");
    expect(at(entry(queries, "q1").messages).type).toBe("User");
  });

  it("attaches the persisted trace, so a reloaded turn is still explainable", () => {
    const queries = rebuildQueries(
      messages,
      flowByQuery([
        {
          role: "assistant",
          content: "a1",
          query_id: "q1",
          trace: { version: 1, duration_ms: 10, steps: [{ kind: "route", tool: "query" }] },
        },
      ]),
      "c1",
      "u1",
    );
    expect(entry(queries, "q1").trace?.steps[0]?.tool).toBe("query");
  });

  it("gives a turn with no trace an empty one, not undefined", () => {
    const queries = rebuildQueries(messages, new Map(), "c1", "u1");
    expect(entry(queries, "q1").trace).toBeNull();
  });

  it("carries the rating the reader cast on the turn", () => {
    // The rating is stored with the turn, so a reloaded turn shows it again: a
    // vote the reader cannot see is a vote they are not sure they cast.
    const queries = rebuildQueries(messages, new Map(), "c1", "u1", { q1: 1 });
    expect(entry(queries, "q1").feedback).toBe(1);
  });

  it("leaves a turn the reader did not rate without a rating", () => {
    const queries = rebuildQueries(messages, new Map(), "c1", "u1", { q1: 1 });
    expect(entry(queries, "q2").feedback).toBeNull();
  });

  it("keeps a negative rating at zero rather than dropping it", () => {
    // Zero is a rating ("disliked"), not the absence of one.
    const queries = rebuildQueries(messages, new Map(), "c1", "u1", { q2: 0 });
    expect(entry(queries, "q2").feedback).toBe(0);
  });
});

describe("replayedConversation", () => {
  const args = {
    id: "c1",
    name: "Tax",
    timestamp: new Date(0),
    collectionNames: ["Docs"],
    queries: {},
    canonicalGraph: null,
    canonicalPresetId: undefined,
    fallback: { graph: null, presetId: "canonical" },
  };

  it("prefers the freshly fetched canonical graph", () => {
    const replayed = replayedConversation({
      ...args,
      canonicalGraph: graph,
      canonicalPresetId: "tax",
      fallback: { graph: { nodes: {}, edges: [] }, presetId: "stale" },
    });
    expect(replayed.graph).toBe(graph);
    expect(replayed.preset_id).toBe("tax");
  });

  it("falls back to the newest persisted snapshot when /init/tree cannot answer", () => {
    // A reload must still draw the picture the conversation had.
    const replayed = replayedConversation({
      ...args,
      fallback: { graph, presetId: "persisted" },
    });
    expect(replayed.graph).toBe(graph);
    expect(replayed.preset_id).toBe("persisted");
  });

  it("is an initialised, error-free conversation", () => {
    const replayed = replayedConversation(args);
    expect(replayed).toMatchObject({
      id: "c1",
      name: "Tax",
      current: "",
      initialized: true,
      error: false,
      enabled_collections: { Docs: true },
    });
  });
});

describe("replaySteps", () => {
  it("finishes completed turns instead of replaying them", () => {
    // Replaying would ask for suggestions on every historical turn.
    expect(replaySteps([typed("completed")])).toEqual([
      { kind: "finish", conversationId: "c1", queryId: "q1" },
    ]);
  });

  it("skips status frames, which would leave a finished turn saying Processing…", () => {
    expect(replaySteps([typed("status")])).toEqual([]);
  });

  it("replays everything else", () => {
    const steps = replaySteps([typed("user_prompt"), typed("text")]);
    expect(steps.map((step) => step.kind)).toEqual(["handle", "handle"]);
  });
});
