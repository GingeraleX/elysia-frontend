/**
 * websocket.test.ts — how a frame is decoded.
 *
 * The cases worth pinning are the two the old `if` chain got right by accident:
 * a `stream_end` marker must not become a transcript entry even though it arrives
 * as a text message, and a graph frame must be routed to the flow view rather
 * than the transcript. Getting either wrong is visible but not obvious: the
 * transcript grows an empty row, or the canvas loses its picture.
 */

import { describe, expect, it } from "bun:test";
import { type Message, type MessageType, type SocketFrame } from "@/domain/chat";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { isLiveChunk, websocketIntent } from "./websocket";

const frame = (type: MessageType, overrides: Partial<Message> = {}): Message => ({
  type,
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { type: "response", metadata: null, objects: [] },
  ...overrides,
});

const graph: GraphPayload = { nodes: {}, edges: [] };
const edge: EdgePayload = { from: "a", to: "b", reasoning: "", tree_index: 0, reset_tree: false };
const trace: TurnTrace = {
  version: 1,
  duration_ms: 812,
  steps: [{ kind: "route", tool: "query" }],
};

describe("websocketIntent", () => {
  it("ignores a missing frame", () => {
    expect(websocketIntent(null)).toEqual({ kind: "ignore" });
    expect(websocketIntent(undefined)).toEqual({ kind: "ignore" });
  });

  it("ignores the backend's own frames", () => {
    // The handshake and the keep-alive carry no conversation at all. They are
    // not messages, and appending them wrote to the store on every connect and
    // every heartbeat — the update-depth loop the socket's heartbeats caused.
    const connected: SocketFrame = { type: "connected", status: "ready" };
    const heartbeat: SocketFrame = { type: "heartbeat" };
    expect(websocketIntent(connected)).toEqual({ kind: "ignore" });
    expect(websocketIntent(heartbeat)).toEqual({ kind: "ignore" });
  });

  it("routes a status line", () => {
    const intent = websocketIntent(
      frame("status", { payload: { text: "Searching collections…" } }),
    );
    expect(intent).toEqual({
      kind: "status",
      conversationId: "c1",
      text: "Searching collections…",
    });
  });

  it("defaults a status frame that carries no text at all", () => {
    // The declaration says a status payload has `text`; the socket has sent one
    // without it. Build the frame legally, then take the field away — the same
    // shape as the wrong-type case below, and the reason `stringField` exists.
    const bare = frame("status", { payload: { text: "" } });
    Reflect.deleteProperty(bare.payload, "text");
    expect(websocketIntent(bare)).toMatchObject({ text: "" });
  });

  it("drops a field whose type the socket lied about", () => {
    // The payload arrives as JSON: the declaration says `title` is a string, and
    // the declaration is a promise the server has broken before. A number would
    // reach the sidebar and be rendered or formatted as if it were a name.
    const lied = frame("title", { payload: { title: "Tax questions", error: "" } });
    Reflect.set(lied.payload, "title", 7);
    expect(websocketIntent(lied)).toMatchObject({ title: "" });
  });

  it("routes a title", () => {
    expect(
      websocketIntent(frame("title", { payload: { title: "Tax questions", error: "" } })),
    ).toEqual({ kind: "title", conversationId: "c1", title: "Tax questions" });
  });

  it("routes entities", () => {
    const intent = websocketIntent(
      frame("ner", { payload: { text: "x", entity_spans: [[0, 1]], noun_spans: [] } }),
    );
    expect(intent).toMatchObject({ kind: "ner", conversationId: "c1", queryId: "q1" });
    if (intent.kind === "ner") expect(intent.ner.entity_spans).toEqual([[0, 1]]);
  });

  it("turns `completed` into a finish request carrying the user, for suggestions", () => {
    expect(websocketIntent(frame("completed", { user_id: "u9" }))).toEqual({
      kind: "completed",
      conversationId: "c1",
      queryId: "q1",
      userId: "u9",
      trace: null,
    });
  });

  it("carries the trace the turn finished with", () => {
    // The panel explains a turn from its trace. Without it on this frame the
    // explanation waited for a reload: the answer was on screen and the panel
    // still said the turn was running.
    const intent = websocketIntent(frame("completed", { payload: { error: "", trace } }));
    expect(intent).toMatchObject({ kind: "completed", trace });
  });

  it("reads no trace out of a completion that carries an unreadable one", () => {
    // The payload is JSON off a socket, and a backend that predates the trace
    // sends none. Both read as "no trace" rather than as a broken turn. Build
    // the frame legally, then break the version — the socket can send this.
    const future = frame("completed", { payload: { error: "", trace } });
    Reflect.set(future.payload, "trace", { version: 99 });
    expect(websocketIntent(future)).toMatchObject({ kind: "completed", trace: null });
  });

  it("routes a graph to the flow view", () => {
    expect(websocketIntent(frame("graph", { payload: graph }))).toEqual({
      kind: "graph",
      conversationId: "c1",
      queryId: "q1",
      graph,
    });
  });

  it("routes an edge to the flow view", () => {
    expect(websocketIntent(frame("edge", { payload: edge }))).toEqual({
      kind: "edge",
      conversationId: "c1",
      queryId: "q1",
      edge,
    });
  });

  it("closes the stream on the marker instead of appending it", () => {
    // The marker arrives as a text message with a response payload, so every
    // later branch would happily append an empty card.
    const intent = websocketIntent(frame("text", { stream_end: true }));
    expect(intent).toEqual({ kind: "stream_end", conversationId: "c1", queryId: "q1" });
  });

  it("lets the marker win over a graph payload", () => {
    // Ordering test: graph is decided first, stream_end second — a frame cannot
    // be both, but the decoder must not fall through to `append`.
    expect(websocketIntent(frame("graph", { stream_end: true, payload: graph })).kind).toBe(
      "graph",
    );
  });

  it("treats the four failure types as a failed turn", () => {
    for (const type of [
      "error",
      "tree_timeout_error",
      "rate_limit_error",
      "authentication_error",
    ] as const) {
      expect(websocketIntent(frame(type)).kind).toBe("failure");
    }
  });

  it("flags the rate limit separately, because it also opens a dialog", () => {
    expect(websocketIntent(frame("rate_limit_error"))).toMatchObject({ rateLimited: true });
    expect(websocketIntent(frame("error"))).toMatchObject({ rateLimited: false });
  });

  it("carries the quota a turn was refused by", () => {
    // The refusal names the quota as data, so the dialog that offers the way
    // forward can show which limit was reached instead of saying "a limit".
    const intent = websocketIntent(
      frame("error", {
        payload: {
          error: "guest_limit_reached",
          quota: {
            limit: 50,
            resets_at: "2026-11-10T00:00:00.000Z",
            scope: "device",
          },
        },
      }),
    );
    expect(intent).toMatchObject({
      kind: "failure",
      quota: { limit: 50, resets_at: "2026-11-10T00:00:00.000Z", scope: "device" },
    });
  });

  it("carries no quota for a failure that names none", () => {
    // An ordinary failure is not a quota, and the dialog must not open for one.
    const intent = websocketIntent(frame("error"));
    expect(intent.kind).toBe("failure");
    if (intent.kind !== "failure") return;
    expect(intent.quota).toBeNull();
  });

  it("drops a quota it cannot read", () => {
    // The socket is JSON: a quota that arrives half-written is a quota the
    // dialog cannot show, so it is dropped rather than shown as zeroes. The
    // frame is built legally and the field is broken afterwards — the same
    // shape as the lying-socket case above.
    const lied = frame("error", { payload: { error: "guest_limit_reached" } });
    Reflect.set(lied.payload, "quota", { limit: 50 });
    const intent = websocketIntent(lied);
    expect(intent.kind).toBe("failure");
    if (intent.kind !== "failure") return;
    expect(intent.quota).toBeNull();
  });

  it("appends a user timeout as an ordinary card", () => {
    // Not in the failure list: it is reported to the user but does not end the turn.
    expect(websocketIntent(frame("user_timeout_error")).kind).toBe("append");
  });

  it("appends a stopped turn as a card, not as a failure", () => {
    // The reader asked for the stop. Treating it as a failure would mark the
    // whole conversation failed and finish the turn twice — the `completed`
    // that follows it is what ends the turn, and it carries the trace.
    const intent = websocketIntent(frame("stopped", { payload: { text: "Stopped." } }));
    expect(intent.kind).toBe("append");
    if (intent.kind === "append") expect(intent.message.streamed).toBeUndefined();
  });

  it("marks a streaming answer chunk live", () => {
    const intent = websocketIntent(frame("text"));
    expect(intent.kind).toBe("append");
    if (intent.kind === "append") expect(intent.message.streamed).toBe(true);
  });

  it("does not mark a finished payload live", () => {
    // A result card is final the moment it arrives: the reasoning pulse would
    // otherwise animate over a table.
    const card = frame("text", {
      payload: { type: "text", metadata: null, code: null, objects: [] },
    });
    expect(isLiveChunk(card)).toBe(false);
    const intent = websocketIntent(card);
    if (intent.kind === "append") expect(intent.message.streamed).toBeUndefined();
  });

  it("appends a suggestion as-is", () => {
    const suggestion = frame("suggestion", {
      payload: { error: "", suggestions: ["Why?"] },
    });
    const intent = websocketIntent(suggestion);
    expect(intent.kind).toBe("append");
    if (intent.kind === "append") expect(intent.message).toBe(suggestion);
  });

  it("does not mark a non-text message live even with a response payload", () => {
    expect(isLiveChunk(frame("User"))).toBe(false);
  });
});
