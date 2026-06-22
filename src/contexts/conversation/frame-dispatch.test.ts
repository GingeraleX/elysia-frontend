/**
 * frame-dispatch.test.ts — which action each intent becomes, and in what order.
 *
 * The decoder (`websocket.test.ts`) already pins the frames → intent mapping, and
 * the store tests pin what each transition does. What was untested is the handoff
 * between them, which is where the ordering rules live: a `completed` frame must
 * clear the status before finishing, and a `failure` must mark the turn failed
 * and open the rate-limit dialog *before* appending the error card.
 *
 * The actions are recorded rather than executed, so a case reads as the call
 * sequence the provider would have made.
 */

import { describe, expect, it } from "bun:test";
import type { Message, MessageType } from "@/domain/chat";
import { dispatchFrame, type FrameActions } from "./frame-dispatch";

const frame = (type: MessageType, overrides: Partial<Message> = {}): Message => ({
  type,
  id: "m1",
  conversation_id: "c1",
  query_id: "q1",
  user_id: "u1",
  payload: { type: "response", metadata: null, objects: [] },
  ...overrides,
});

/**
 * Records the call sequence. Transitions that carry only ids record `name:ids`;
 * the ones that carry a payload record just the name, because the payload is
 * already pinned by the decoder's own tests.
 */
function recorder(): { calls: string[]; actions: FrameActions } {
  const calls: string[] = [];
  const ids = (...args: unknown[]) => args.filter((a) => typeof a === "string").join(",");
  return {
    calls,
    actions: {
      setStatus: (text, conversationId) => calls.push(`status:${text}:${conversationId}`),
      setTitle: (title, conversationId) => calls.push(`title:${title}:${conversationId}`),
      updateNER: (...args) => calls.push(`ner:${ids(...args)}`),
      finish: (conversationId, queryId, trace) =>
        calls.push(`finish:${conversationId},${queryId},${trace ? "traced" : "untraced"}`),
      refreshErpWrites: (conversationId) => calls.push(`refreshErpWrites:${conversationId}`),
      addSuggestion: (conversationId, queryId, userId) =>
        calls.push(`suggestion:${conversationId},${queryId},${userId}`),
      setGraph: () => calls.push("graph"),
      addEdge: (...args) => calls.push(`edge:${ids(...args)}`),
      endStream: (conversationId, queryId) => calls.push(`endStream:${conversationId},${queryId}`),
      markError: (conversationId) => calls.push(`error:${conversationId}`),
      append: () => calls.push("append"),
      rateLimited: () => calls.push("rateLimited"),
      quotaExhausted: (quota) => calls.push(`quota:${quota.limit}`),
    },
  };
}

describe("dispatchFrame", () => {
  it("does nothing for a frame it cannot place", () => {
    const { calls, actions } = recorder();
    dispatchFrame(null, actions);
    dispatchFrame(undefined, actions);
    expect(calls).toEqual([]);
  });

  it("routes a status line", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("status", { payload: { text: "Searching…" } }), actions);
    expect(calls).toEqual(["status:Searching…:c1"]);
  });

  it("clears the status before finishing a completed turn", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("completed", { user_id: "u9" }), actions);
    // Order matters: the row must stop saying "Processing…" before it is finished.
    expect(calls).toEqual([
      "status::c1",
      "finish:c1,q1,untraced",
      "refreshErpWrites:c1",
      "suggestion:c1,q1,u9",
    ]);
  });

  it("re-reads the staged-write queue when a turn completes", () => {
    // A turn can stage an ERP proposal the card has never seen: the queue was
    // last read before the proposal existed, and nothing else re-reads it until
    // a decision or a reload. Finishing the turn is the moment to look again.
    const { calls, actions } = recorder();
    dispatchFrame(frame("completed"), actions);
    expect(calls).toContain("refreshErpWrites:c1");
  });

  it("finishes the turn with the trace it ended on", () => {
    // The panel explains a turn from its trace, so the finish has to carry it:
    // finishing without one left the explanation waiting for a reload.
    const { calls, actions } = recorder();
    dispatchFrame(
      frame("completed", {
        payload: { error: "", trace: { version: 1, duration_ms: 812, steps: [] } },
      }),
      actions,
    );
    expect(calls).toEqual([
      "status::c1",
      "finish:c1,q1,traced",
      "refreshErpWrites:c1",
      "suggestion:c1,q1,u1",
    ]);
  });

  it("opens the rate-limit dialog before appending the failure card", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("rate_limit_error"), actions);
    // The card is last, so nothing appended after it can overwrite it.
    expect(calls).toEqual([
      "error:c1",
      "finish:c1,q1,untraced",
      "refreshErpWrites:c1",
      "status::c1",
      "rateLimited",
      "append",
    ]);
  });

  it("does not open the dialog when the failure is not a rate limit", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("error"), actions);
    expect(calls).toEqual([
      "error:c1",
      "finish:c1,q1,untraced",
      "refreshErpWrites:c1",
      "status::c1",
      "append",
    ]);
  });

  it("opens the upgrade dialog before appending the card of a refused quota", () => {
    // The quota was exhausted: the dialog that offers the way forward opens,
    // and it opens before the card is appended, so nothing that is appended
    // after it can cover it.
    const { calls, actions } = recorder();
    dispatchFrame(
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
      actions,
    );
    expect(calls).toEqual([
      "error:c1",
      "finish:c1,q1,untraced",
      "refreshErpWrites:c1",
      "status::c1",
      "quota:50",
      "append",
    ]);
  });

  it("closes the stream on the marker instead of appending it", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("text", { stream_end: true }), actions);
    expect(calls).toEqual(["endStream:c1,q1"]);
  });

  it("appends an ordinary text frame to the transcript", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("text"), actions);
    expect(calls).toEqual(["append"]);
  });

  it("appends a user timeout without ending the turn", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("user_timeout_error"), actions);
    expect(calls).toEqual(["append"]);
  });

  it("sends a graph to the flow view and never to the transcript", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("graph", { payload: { nodes: {}, edges: [] } }), actions);
    expect(calls).toEqual(["graph"]);
  });

  it("sends an edge to the flow view", () => {
    const { calls, actions } = recorder();
    dispatchFrame(
      frame("edge", {
        payload: { from: "a", to: "b", reasoning: "", tree_index: 0, reset_tree: false },
      }),
      actions,
    );
    expect(calls).toEqual(["edge:c1,q1"]);
  });

  it("renames and routes entities", () => {
    const { calls, actions } = recorder();
    dispatchFrame(frame("title", { payload: { title: "Tax questions", error: "" } }), actions);
    dispatchFrame(
      frame("ner", { payload: { text: "x", entity_spans: [], noun_spans: [] } }),
      actions,
    );
    expect(calls).toEqual(["title:Tax questions:c1", "ner:c1,q1"]);
  });
});
