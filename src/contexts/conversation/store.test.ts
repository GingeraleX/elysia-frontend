/**
 * store.test.ts — what a transition does to the conversation list.
 *
 * Two properties are checked for almost every transition, because they are what
 * the provider relied on when these were inline `setState` closures:
 *
 *  - the matching conversation changes;
 *  - every other conversation is returned as the *same object*, so unrelated
 *    rows do not re-render and a stale frame cannot disturb them.
 *
 * The cases that are not about that property are the ones the code comments warn
 * about: a frame for a turn a reload has not replayed, "select all" forgetting a
 * collection imported after the conversation was built, and a stream flag left
 * set on the transcript of a finished turn.
 */

import { describe, expect, it } from "bun:test";
import { type Message, type Query } from "@/domain/chat";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { type Conversation } from "../../components/types";
import { at, entry } from "@/lib/narrow";
import {
  allEnabled,
  appendMessages,
  applyAllCollections,
  buildQuery,
  buildSuggestionMessage,
  draftConversation,
  enabledCollections,
  feedbackAction,
  lastSuggestions,
  nextQueryIndex,
  toggleCollection,
  withAllErrors,
  withAllStatuses,
  withConversation,
  withEdge,
  withEnabledCollections,
  withError,
  withFeedback,
  withFinished,
  withGraph,
  hasQuery,
  withName,
  withNER,
  withQuery,
  withSeededCollections,
  withStatus,
  withStreamEnded,
} from "./store";

const message = (overrides: Partial<Message> = {}): Message => ({
  type: "text",
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { type: "response", metadata: {}, objects: [{ text: "hi" }] },
  ...overrides,
});

const query = (overrides: Partial<Query> = {}): Query => ({
  id: "q1",
  query: "why?",
  messages: [],
  finished: false,
  query_start: new Date(0),
  query_end: null,
  feedback: null,
  NER: null,
  index: 0,
  ...overrides,
});

const conversation = (overrides: Partial<Conversation> = {}): Conversation => ({
  id: "c1",
  name: "One",
  enabled_collections: { Docs: true },
  queries: {},
  current: "",
  timestamp: new Date(0),
  initialized: true,
  error: false,
  graph: null,
  preset_id: "canonical",
  ...overrides,
});

const list = (...conversations: Conversation[]) => conversations;

/** A conversation that must come back untouched, by identity. */
const bystander = conversation({ id: "c2", name: "Two", enabled_collections: { Other: false } });

describe("allEnabled", () => {
  it("marks every name enabled", () => {
    expect(allEnabled(["A", "B"])).toEqual({ A: true, B: true });
  });

  it("is empty for no names — not a shared mutable object", () => {
    const first = allEnabled([]);
    const second = allEnabled([]);
    expect(first).toEqual({});
    expect(first).not.toBe(second);
  });
});

describe("withStatus / withAllStatuses", () => {
  it("sets the status of the matching conversation only", () => {
    const before = list(conversation(), bystander);
    const after = withStatus(before, "c1", "Searching…");
    expect(at(after).current).toBe("Searching…");
    expect(after[1]).toBe(bystander);
  });

  it("leaves every conversation alone when the id does not match", () => {
    const before = list(conversation(), bystander);
    const after = withStatus(before, "nope", "Searching…");
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(bystander);
  });

  it("sets every status at once, including the empty string", () => {
    const after = withAllStatuses(list(conversation(), bystander), "");
    expect(after.map((c) => c.current)).toEqual(["", ""]);
  });
});

describe("withName", () => {
  it("renames the matching conversation", () => {
    const after = withName(list(conversation(), bystander), "c1", "Renamed");
    expect(at(after).name).toBe("Renamed");
    expect(at(after, 1).name).toBe("Two");
  });
});

describe("appendMessages", () => {
  it("appends to the turn and marks the conversation initialised", () => {
    const before = list(conversation({ initialized: false, queries: { q1: query() } }));
    const { conversations, appended } = appendMessages(before, "c1", "q1", [message()]);
    expect(appended).toBe(true);
    expect(at(conversations).initialized).toBe(true);
    expect(entry(at(conversations).queries, "q1").messages).toHaveLength(1);
  });

  it("keeps existing messages in order", () => {
    const before = list(
      conversation({ queries: { q1: query({ messages: [message({ id: "first" })] }) } }),
    );
    const after = appendMessages(before, "c1", "q1", [message({ id: "second" })]).conversations;
    expect(entry(at(after).queries, "q1").messages.map((m) => m.id)).toEqual(["first", "second"]);
  });

  it("reports a frame for an unknown turn instead of inventing one", () => {
    // A socket can outlive a reload: the frame arrives before the transcript is
    // replayed, and creating the turn here would produce a turn with no question.
    const before = list(conversation({ queries: {} }));
    const { conversations, appended } = appendMessages(before, "c1", "ghost", [message()]);
    expect(appended).toBe(false);
    expect(conversations).toBe(before);
    expect(conversations[0]).toBe(before[0]);
    expect(at(conversations).queries).toEqual({});
  });
});

describe("list identity on no-op frames", () => {
  // React bails out of a setState whose value is unchanged, so a transition
  // that matches nothing must return the *same array*. Returning a fresh
  // `.map()` result per orphan frame re-renders every consumer of the
  // conversation list — which is how a flooded socket (the backend down,
  // frames arriving for turns that never loaded) reached
  // "Maximum update depth exceeded".
  const before = list(conversation({ queries: { q1: query() } }), bystander);

  it("appendMessages leaves the list alone when no conversation matches", () => {
    expect(appendMessages(before, "ghost", "q1", [message()]).conversations).toBe(before);
  });

  it("query transitions leave the list alone for an unknown conversation or turn", () => {
    expect(withGraph(before, "c1", "ghost", { nodes: {}, edges: [] })).toBe(before);
    expect(withGraph(before, "ghost", "q1", { nodes: {}, edges: [] })).toBe(before);
    expect(withFeedback(before, "ghost", "q1", 1)).toBe(before);
    expect(withFinished(before, "ghost", "q1", new Date(), null)).toBe(before);
  });

  it("conversation transitions leave the list alone when the id does not match", () => {
    expect(withStatus(before, "ghost", "Searching…")).toBe(before);
    expect(withName(before, "ghost", "Renamed")).toBe(before);
    expect(withError(before, "ghost")).toBe(before);
    expect(withEnabledCollections(before, "ghost", { Z: true })).toBe(before);
    expect(toggleCollection(before, "ghost", "Docs")).toBe(before);
    expect(withQuery(before, "ghost", query({ id: "q9" }))).toBe(before);
  });

  it("session-wide transitions leave the list alone when nothing changed", () => {
    // Every socket close clears the status and marks the session failed, over
    // and over: a list that already carries those values must come back as the
    // same array, or each close re-renders every consumer of the list.
    expect(withAllStatuses(before, "")).toBe(before);
    const failed = list(conversation({ error: true }), conversation({ id: "c2", error: true }));
    expect(withAllErrors(failed)).toBe(failed);
  });

  it("session-wide transitions return a new list when something changed", () => {
    expect(withAllStatuses(before, "Searching…")).not.toBe(before);
    expect(withAllErrors(before)).not.toBe(before);
  });

  it("still returns a new array when something actually changed", () => {
    expect(withStatus(before, "c1", "Searching…")).not.toBe(before);
    expect(appendMessages(before, "c1", "q1", [message()]).conversations).not.toBe(before);
  });
});

describe("hasQuery", () => {
  // A socket can outlive the transcript it refers to: after a reload a frame
  // can arrive for a turn that was never replayed. Follow-up generation used to
  // ask the backend anyway, which bought an error for a card with nowhere to
  // render.
  const before = list(conversation({ queries: { q1: query() } }), bystander);

  it("finds a turn that is in memory", () => {
    expect(hasQuery(before, "c1", "q1")).toBe(true);
  });

  it("rejects an unknown turn, an unknown conversation and an empty list", () => {
    expect(hasQuery(before, "c1", "ghost")).toBe(false);
    expect(hasQuery(before, "ghost", "q1")).toBe(false);
    expect(hasQuery([], "c1", "q1")).toBe(false);
  });
});

describe("collections", () => {
  it("replaces the map wholesale", () => {
    const after = withEnabledCollections(list(conversation(), bystander), "c1", { Z: false });
    expect(at(after).enabled_collections).toEqual({ Z: false });
    expect(after[1]).toBe(bystander);
  });

  it("flips one collection and keeps the rest", () => {
    const before = list(conversation({ enabled_collections: { A: true, B: false } }));
    const after = toggleCollection(before, "c1", "B");
    expect(at(after).enabled_collections).toEqual({ A: true, B: true });
  });

  it("turns an enabled collection off, so the toggle is not one-way", () => {
    const before = list(conversation({ enabled_collections: { A: true } }));
    expect(toggleCollection(before, "c1", "A").at(0)?.enabled_collections).toEqual({ A: false });
  });

  it("treats a collection that was never toggled as off, so the first click enables it", () => {
    const before = list(conversation({ enabled_collections: {} }));
    expect(toggleCollection(before, "c1", "New").at(0)?.enabled_collections).toEqual({
      New: true,
    });
  });

  it("select-all covers collections imported after the conversation was built", () => {
    // The remembered map is what made this wrong: "Docs" was in it, "Imported" was not.
    const before = list(conversation({ enabled_collections: { Docs: false } }));
    const after = applyAllCollections(before, "c1", ["Docs", "Imported"], true);
    expect(at(after).enabled_collections).toEqual({ Docs: true, Imported: true });
  });

  it("select-none turns every known name off", () => {
    const before = list(conversation({ enabled_collections: { Docs: true } }));
    const after = applyAllCollections(before, "c1", ["Docs", "Imported"], false);
    expect(at(after).enabled_collections).toEqual({ Docs: false, Imported: false });
  });

  it("seeds only the conversations that have no map", () => {
    const seeded = conversation({ id: "c1", enabled_collections: {} });
    const alreadySet = conversation({ id: "c2", enabled_collections: { B: false } });
    const after = withSeededCollections(list(seeded, alreadySet), ["A", "B"]);
    expect(at(after).enabled_collections).toEqual({ A: true, B: true });
    expect(after[1]).toBe(alreadySet);
  });
});

describe("flow view", () => {
  const graph: GraphPayload = { nodes: {}, edges: [] };
  const hop = (overrides: Partial<EdgePayload> = {}): EdgePayload => ({
    from: "a",
    to: "b",
    reasoning: "",
    tree_index: 0,
    reset_tree: false,
    ...overrides,
  });

  it("stores the graph on the turn, not in the transcript", () => {
    const before = list(conversation({ queries: { q1: query() } }));
    const after = withGraph(before, "c1", "q1", graph);
    expect(entry(at(after).queries, "q1").graph).toBe(graph);
    expect(entry(at(after).queries, "q1").messages).toEqual([]);
  });

  it("resets the traversal on the first hop of a turn", () => {
    const before = list(
      conversation({ queries: { q1: query({ edges: [hop({ from: "old", to: "old" })] }) } }),
    );
    const after = withEdge(before, "c1", "q1", hop({ reset_tree: true }));
    expect(entry(at(after).queries, "q1").edges).toHaveLength(1);
    expect(at(entry(at(after).queries, "q1").edges ?? []).from).toBe("a");
  });

  it("appends later hops", () => {
    const before = list(conversation({ queries: { q1: query({ edges: [hop()] }) } }));
    const after = withEdge(before, "c1", "q1", hop({ to: "c" }));
    expect(entry(at(after).queries, "q1").edges).toHaveLength(2);
  });

  it("appends onto a turn saved before the flow protocol existed", () => {
    // `edges` is optional on a transcript persisted by an older build.
    const before = list(conversation({ queries: { q1: query({ edges: undefined }) } }));
    expect(entry(at(withEdge(before, "c1", "q1", hop())).queries, "q1").edges).toHaveLength(1);
  });
});

describe("withQuery", () => {
  it("adds the turn under its own id", () => {
    const after = withQuery(list(conversation(), bystander), "c1", query({ id: "q9" }));
    expect(Object.keys(at(after).queries)).toEqual(["q9"]);
    expect(after[1]).toBe(bystander);
  });
});

describe("withFinished / withStreamEnded", () => {
  const ended = new Date(1_700_000_000_000);
  const trace: TurnTrace = {
    version: 1,
    duration_ms: 812,
    steps: [{ kind: "route", tool: "query" }],
  };

  it("closes the turn and stamps the end", () => {
    const before = list(conversation({ queries: { q1: query() } }));
    const after = withFinished(before, "c1", "q1", ended, null);
    expect(entry(at(after).queries, "q1").finished).toBe(true);
    expect(entry(at(after).queries, "q1").query_end).toBe(ended);
  });

  it("adopts the trace the turn ended on", () => {
    // The panel explains a turn from its trace, and a live turn had none until
    // a reload rebuilt it from storage — so the page a reader opens on said the
    // turn was still running long after the answer had arrived.
    const before = list(conversation({ queries: { q1: query() } }));
    const after = withFinished(before, "c1", "q1", ended, trace);
    expect(entry(at(after).queries, "q1").trace).toEqual(trace);
  });

  it("keeps the trace it already had when the turn ends without one", () => {
    // A turn that dies mid-answer sends a failure, not a completion, and a
    // failure carries no trace. Closing it must not erase what it recorded.
    const before = list(conversation({ queries: { q1: query({ trace }) } }));
    const after = withFinished(before, "c1", "q1", ended, null);
    expect(entry(at(after).queries, "q1").trace).toEqual(trace);
  });

  it("clears a streaming flag left over from persistence", () => {
    // The flag is only written live, but a transcript adopted from storage can
    // still carry it — and the reasoning pulse reads it.
    const before = list(
      conversation({ queries: { q1: query({ messages: [message({ streamed: true })] }) } }),
    );
    const after = withFinished(before, "c1", "q1", ended, null);
    expect(at(entry(at(after).queries, "q1").messages).streamed).toBe(false);
  });

  it("keeps messages that were not streaming by identity", () => {
    const settled = message({ id: "settled" });
    const before = list(conversation({ queries: { q1: query({ messages: [settled] }) } }));
    expect(at(entry(at(withStreamEnded(before, "c1", "q1", ended)).queries, "q1").messages)).toBe(
      settled,
    );
  });

  it("closes the stream without finishing the turn", () => {
    // Title, audit and persistence still run after the marker.
    const before = list(
      conversation({ queries: { q1: query({ messages: [message({ streamed: true })] }) } }),
    );
    const after = withStreamEnded(before, "c1", "q1", ended);
    expect(entry(at(after).queries, "q1").finished).toBe(false);
    expect(entry(at(after).queries, "q1").query_end).toBe(ended);
    expect(at(entry(at(after).queries, "q1").messages).streamed).toBe(false);
  });
});

describe("withNER / withFeedback", () => {
  const ner = { text: "x", entity_spans: [], noun_spans: [] };

  it("stores the entities on the turn", () => {
    const after = withNER(list(conversation({ queries: { q1: query() } })), "c1", "q1", ner);
    expect(entry(at(after).queries, "q1").NER).toEqual(ner);
  });

  it("sets feedback", () => {
    const after = withFeedback(list(conversation({ queries: { q1: query() } })), "c1", "q1", 1);
    expect(entry(at(after).queries, "q1").feedback).toBe(1);
  });

  it("clears feedback with null, which is what a retraction stores", () => {
    const before = list(conversation({ queries: { q1: query({ feedback: -1 }) } }));
    expect(entry(at(withFeedback(before, "c1", "q1", null)).queries, "q1").feedback).toBeNull();
  });
});

describe("errors", () => {
  it("marks one conversation and leaves the other by identity", () => {
    const first = conversation();
    const after = withError(list(first, bystander), "c2");
    expect(after[0]).toBe(first);
    expect(at(after, 1).error).toBe(true);
  });

  it("marks every conversation for a session-level failure", () => {
    expect(withAllErrors(list(conversation(), bystander)).map((c) => c.error)).toEqual([
      true,
      true,
    ]);
  });
});

describe("nextQueryIndex", () => {
  it("counts the turns already stored", () => {
    const before = list(
      conversation({ queries: { a: query({ index: 0 }), b: query({ index: 1 }) } }),
    );
    expect(nextQueryIndex(before, "c1", "new")).toBe(2);
  });

  it("keeps the stored index when the turn already exists", () => {
    const before = list(conversation({ queries: { q1: query({ index: 7 }) } }));
    expect(nextQueryIndex(before, "c1", "q1")).toBe(7);
  });

  it("starts at zero for an unknown conversation", () => {
    expect(nextQueryIndex(list(), "ghost", "q1")).toBe(0);
  });
});

describe("buildQuery", () => {
  it("opens the turn with the user's question", () => {
    const built = buildQuery({
      conversationId: "c1",
      prompt: "why is the sky blue?",
      queryId: "q1",
      userId: "u1",
      conversations: list(conversation()),
    });
    expect(built.query).toBe("why is the sky blue?");
    expect(built.messages).toHaveLength(1);
    expect(at(built.messages).type).toBe("User");
    expect(at(built.messages).payload).toEqual({
      type: "text",
      metadata: {},
      code: { language: "", title: "", text: "" },
      objects: ["why is the sky blue?"],
    });
  });

  it("is an open, unrated turn with no entities yet", () => {
    const built = buildQuery({
      conversationId: "c1",
      prompt: "q",
      queryId: "q1",
      userId: "u1",
      conversations: [],
    });
    expect(built.finished).toBe(false);
    expect(built.query_end).toBeNull();
    expect(built.feedback).toBeNull();
    expect(built.NER).toBeNull();
  });

  it("indexes the turn after the ones already stored", () => {
    const before = list(
      conversation({ queries: { a: query({ index: 0 }), b: query({ index: 1 }) } }),
    );
    const built = buildQuery({
      conversationId: "c1",
      prompt: "q",
      queryId: "new",
      userId: "u1",
      conversations: before,
    });
    expect(built.index).toBe(2);
  });

  it("orders replayed messages after the question", () => {
    const built = buildQuery({
      conversationId: "c1",
      prompt: "q",
      queryId: "q1",
      userId: "u1",
      conversations: [],
      messages: [message({ id: "answer" })],
      index: 3,
    });
    expect(built.messages.map((m) => m.id)).toEqual([at(built.messages).id, "answer"]);
    expect(built.index).toBe(3);
  });

  it("gives every turn's question its own id", () => {
    const args = {
      conversationId: "c1",
      prompt: "q",
      queryId: "q1",
      userId: "u1",
      conversations: [],
    };
    expect(at(buildQuery(args).messages).id).not.toBe(at(buildQuery(args).messages).id);
  });
});

describe("enabledCollections", () => {
  it("names only the enabled collections of the current conversation", () => {
    const before = list(
      conversation({ id: "c1", enabled_collections: { Docs: true, Skip: false } }),
      conversation({ id: "c2", enabled_collections: { Other: true } }),
    );
    expect(enabledCollections(before, "c1")).toEqual(["Docs"]);
  });

  it("does not merge across conversations, which duplicated the BM25 class list", () => {
    // Two conversations sharing "Docs" used to yield ["Docs", "Docs"].
    const before = list(
      conversation({ id: "c1", enabled_collections: { Docs: true } }),
      conversation({ id: "c2", enabled_collections: { Docs: true } }),
    );
    expect(enabledCollections(before, "c1")).toEqual(["Docs"]);
  });

  it("returns nothing when there is no current conversation", () => {
    expect(enabledCollections(list(conversation()), null)).toEqual([]);
    expect(enabledCollections([], "c1")).toEqual([]);
  });
});

describe("draftConversation", () => {
  const graph: GraphPayload = { nodes: {}, edges: [] };

  it("carries the defaults of a conversation that has not run a turn", () => {
    const draft = draftConversation({
      id: "c1",
      graph,
      presetId: "tax",
      collectionNames: ["Docs"],
      timestamp: new Date(0),
    });
    expect(draft).toMatchObject({
      id: "c1",
      graph,
      preset_id: "tax",
      queries: {},
      current: "",
      initialized: false,
      error: false,
      enabled_collections: { Docs: true },
    });
  });

  it("falls back to the canonical preset when the tree did not name one", () => {
    const draft = draftConversation({
      id: "c1",
      graph,
      presetId: undefined,
      collectionNames: [],
      timestamp: new Date(0),
    });
    expect(draft.preset_id).toBe("canonical");
  });

  it("does not share the initial map between conversations", () => {
    // initialConversation is a module-level object: spreading it is what keeps
    // two drafts from writing into the same queries/enabled_collections.
    const first = draftConversation({
      id: "a",
      graph,
      presetId: undefined,
      collectionNames: ["X"],
      timestamp: new Date(0),
    });
    const second = draftConversation({
      id: "b",
      graph,
      presetId: undefined,
      collectionNames: ["Y"],
      timestamp: new Date(0),
    });
    expect(first.enabled_collections).not.toBe(second.enabled_collections);
    expect(first.queries).not.toBe(second.queries);
  });
});

describe("feedbackAction", () => {
  it("sets a rating the turn does not carry yet", () => {
    expect(feedbackAction(null, 1)).toBe("set");
    expect(feedbackAction(-1, 1)).toBe("set");
  });

  it("retracts the rating the turn already carries", () => {
    // The same button is both "agree" and "undo", so the comparison is on the
    // stored value rather than on the button's sign.
    expect(feedbackAction(1, 1)).toBe("retract");
    expect(feedbackAction(-1, -1)).toBe("retract");
  });

  it("treats zero as a value, not as a missing one", () => {
    expect(feedbackAction(0, 0)).toBe("retract");
    expect(feedbackAction(null, 0)).toBe("set");
  });
});

describe("buildSuggestionMessage", () => {
  it("carries the suggestions under the key the reader looks for", () => {
    const message = buildSuggestionMessage({
      conversationId: "c1",
      queryId: "q1",
      userId: "u1",
      suggestions: ["And then?", "Why?"],
      error: "",
    });
    expect(message.type).toBe("suggestion");
    expect(message.payload).toEqual({ error: "", suggestions: ["And then?", "Why?"] });
    expect(message.conversation_id).toBe("c1");
    expect(message.query_id).toBe("q1");
    expect(message.user_id).toBe("u1");
  });

  it("keeps the error, so a failed generation still explains itself", () => {
    const message = buildSuggestionMessage({
      conversationId: "c1",
      queryId: "q1",
      userId: "u1",
      suggestions: [],
      error: "model timed out",
    });
    expect(message.payload).toMatchObject({ error: "model timed out", suggestions: [] });
  });
});

describe("lastSuggestions", () => {
  const suggestion = (suggestions: string[], queryId = "q1") =>
    message({
      type: "suggestion",
      query_id: queryId,
      payload: { error: "", suggestions },
    });

  it("returns the newest suggestion list of the active conversation", () => {
    const before = list(
      conversation({
        queries: {
          q1: query({ id: "q1", messages: [suggestion(["old"], "q1")] }),
          q2: query({ id: "q2", messages: [suggestion(["new"], "q2")] }),
        },
      }),
    );
    expect(lastSuggestions(before, "c1")).toEqual(["new"]);
  });

  it("looks across turns, since the last answer may be in any of them", () => {
    const before = list(
      conversation({
        queries: {
          q1: query({ id: "q1", messages: [suggestion(["only"], "q1")] }),
          q2: query({ id: "q2", messages: [message({ query_id: "q2" })] }),
        },
      }),
    );
    expect(lastSuggestions(before, "c1")).toEqual(["only"]);
  });

  it("returns nothing for a conversation that is not current", () => {
    expect(lastSuggestions(list(conversation()), "other")).toEqual([]);
    expect(lastSuggestions(list(conversation()), null)).toEqual([]);
  });

  it("returns nothing before any suggestion arrived", () => {
    expect(lastSuggestions(list(conversation()), "c1")).toEqual([]);
  });
});

describe("withConversation: adding a loaded conversation", () => {
  it("adds a conversation the list does not hold", () => {
    const before = list(conversation({ id: "c1" }));
    const after = withConversation(before, conversation({ id: "c2" }));
    expect(after.map((entry) => entry.id)).toEqual(["c1", "c2"]);
  });

  it("does not add the same conversation twice", () => {
    // The address bar and the sidebar can ask for the same conversation; two
    // copies of one transcript would show it twice.
    const before = list(conversation({ id: "c1" }));
    const after = withConversation(before, conversation({ id: "c1" }));
    expect(after).toHaveLength(1);
  });

  it("hands back the same list when nothing changed, so React can bail out", () => {
    const before = list(conversation({ id: "c1" }));
    expect(withConversation(before, conversation({ id: "c1" }))).toBe(before);
  });
});
