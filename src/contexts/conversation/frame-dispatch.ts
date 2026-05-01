/**
 * frame-dispatch.ts — what one socket frame means for the conversation state.
 *
 * `websocket.ts` decodes a frame into an intent; this module is the only place
 * that knows which setter or API call an intent turns into. It was inline in the
 * provider, where it could only be exercised by mounting one — and the rule it
 * carries is an ordering, not a mapping: a `failure` frame marks the conversation
 * failed, finishes the turn, clears the status, opens the rate-limit dialog if
 * the backend said so, and *then* appends the error card, so the card is not
 * immediately overwritten and the spinner is not left running.
 *
 * Taking the actions as a parameter rather than closing over setters is what
 * makes that order assertable: the test passes a recorder and reads the call
 * sequence.
 */

import type { EdgePayload, GraphPayload } from "@enviria/contracts";
import type { Message, NERPayload } from "@/domain/chat";
import { websocketIntent } from "./websocket";

/** Everything a frame may need to do, as the provider implements it. */
export interface FrameActions {
  setStatus: (text: string, conversationId: string) => void;
  setTitle: (title: string, conversationId: string) => void;
  updateNER: (conversationId: string, queryId: string, ner: NERPayload) => void;
  finish: (conversationId: string, queryId: string) => void;
  addSuggestion: (conversationId: string, queryId: string, userId: string) => void;
  setGraph: (conversationId: string, queryId: string, graph: GraphPayload) => void;
  addEdge: (conversationId: string, queryId: string, edge: EdgePayload) => void;
  endStream: (conversationId: string, queryId: string) => void;
  markError: (conversationId: string) => void;
  append: (message: Message, conversationId: string, queryId: string) => void;
  rateLimited: () => void;
}

/**
 * Apply one frame. A frame that means nothing (`ignore`) is a no-op, including a
 * missing message — the socket reconnects and replays, so `null` is normal.
 */
export function dispatchFrame(message: Message | null | undefined, actions: FrameActions): void {
  const intent = websocketIntent(message);
  if (intent.kind === "ignore") return;
  if (process.env.NODE_ENV === "development") {
    console.log("Handling message type:", message?.type);
  }

  switch (intent.kind) {
    case "status":
      actions.setStatus(intent.text, intent.conversationId);
      return;
    case "title":
      actions.setTitle(intent.title, intent.conversationId);
      return;
    case "ner":
      actions.updateNER(intent.conversationId, intent.queryId, intent.ner);
      return;
    case "completed":
      // Clear the status before finishing, so the row stops saying "Processing…"
      actions.setStatus("", intent.conversationId);
      actions.finish(intent.conversationId, intent.queryId);
      actions.addSuggestion(intent.conversationId, intent.queryId, intent.userId);
      return;
    case "graph":
      // Stored on the query, then stop: graph/edge never enter the transcript.
      actions.setGraph(intent.conversationId, intent.queryId, intent.graph);
      return;
    case "edge":
      actions.addEdge(intent.conversationId, intent.queryId, intent.edge);
      return;
    case "stream_end":
      // The marker carries no text, so it must not become a transcript entry —
      // it only closes the stream it terminates.
      actions.endStream(intent.conversationId, intent.queryId);
      return;
    case "failure":
      actions.markError(intent.conversationId);
      actions.finish(intent.conversationId, intent.queryId);
      actions.setStatus("", intent.conversationId);
      if (intent.rateLimited) actions.rateLimited();
      // Last: the failure is also shown as a card in the transcript.
      actions.append(intent.message, intent.conversationId, intent.queryId);
      return;
    case "append":
      actions.append(intent.message, intent.conversationId, intent.queryId);
      return;
  }
}
