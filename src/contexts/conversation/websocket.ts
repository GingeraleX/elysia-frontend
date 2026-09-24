/**
 * What a websocket frame asks the conversation store to do.
 *
 * The socket is the only writer of a conversation while a turn is live, and the
 * handler that used to decode it was a chain of `if`s inside the provider: seven
 * branches, four of which shared an error path, plus one implicit `else` that
 * appends to the transcript. Two of its rules were not visible from the code:
 *
 *  - `graph` and `edge` are never transcript entries — they are the flow view,
 *    stored on the turn, and a frame that is routed there must stop;
 *  - `stream_end` wins over every fallthrough even though it arrives as an
 *    ordinary text message, because the marker has no text to render.
 *
 * Both are decisions about ordering, which is exactly what a decoder makes
 * explicit and a test can pin.
 */

import {
  type Message,
  type NERPayload,
  type SocketFrame,
  type TransportFrame,
  TRANSPORT_FRAME_TYPES,
} from "@/domain/chat";
import {
  readQuotaPayload,
  type EdgePayload,
  type GraphPayload,
  type QuotaPayload,
  type TurnTrace,
} from "@enviria/contracts";
import { decodeTurnTrace } from "@/lib/trace";

/** Message types that end a turn in failure. */
const FAILURE_TYPES = ["error", "tree_timeout_error", "rate_limit_error", "authentication_error"];

/**
 * True for one of the backend's own frames: the handshake and the keep-alive.
 *
 * They carry no conversation, no turn and no text, and they are not part of the
 * transcript vocabulary — the backend sends them as plain JSON, so their type
 * is not in `MESSAGE_TYPES` at all. The decoder used to fall through to
 * "append" for them, which meant every connect and every heartbeat wrote to
 * the store and scheduled a React update: the update-depth loop the socket's
 * own heartbeats caused.
 */
function isTransportFrame(frame: SocketFrame): frame is TransportFrame {
  const type: string = frame.type;
  return TRANSPORT_FRAME_TYPES.some((known) => known === type);
}

export type WsIntent =
  /** A status line for the conversation, e.g. "Searching collections…". */
  | { kind: "status"; conversationId: string; text: string }
  /** The backend named the conversation; rename it. */
  | { kind: "title"; conversationId: string; title: string }
  /** Entities for the turn's highlighting. */
  | { kind: "ner"; conversationId: string; queryId: string; ner: NERPayload }
  /** The turn is over: clear the status, finish it, then ask for suggestions. */
  | {
      kind: "completed";
      conversationId: string;
      queryId: string;
      userId: string;
      /** What the turn recorded about itself, or null when it recorded nothing. */
      trace: TurnTrace | null;
    }
  /** The graph available to this turn — flow view, never the transcript. */
  | { kind: "graph"; conversationId: string; queryId: string; graph: GraphPayload }
  /** One traversal hop — flow view, never the transcript. */
  | { kind: "edge"; conversationId: string; queryId: string; edge: EdgePayload }
  /** The answer text has stopped growing, though the turn has not finished. */
  | { kind: "stream_end"; conversationId: string; queryId: string }
  /** A turn-ending failure, which is also shown as a card in the transcript. */
  | {
      kind: "failure";
      conversationId: string;
      queryId: string;
      rateLimited: boolean;
      /** The quota the turn was refused by, when the refusal names one. */
      quota: QuotaPayload | null;
      message: Message;
    }
  /** Anything the renderer shows: answers, result cards, warnings, suggestions. */
  | { kind: "append"; conversationId: string; queryId: string; message: Message }
  | { kind: "ignore" };

/**
 * True for a chunk of the answer that is still being written.
 *
 * Everything else — a result card, an error, a suggestion — is final the moment
 * it arrives, so the reasoning pulse must not animate over it.
 */
export function isLiveChunk(message: Message): boolean {
  if (message.type !== "text") return false;
  // `in` narrows the payload union to the members that carry a discriminant —
  // the ones a chunk can actually be.
  return "type" in message.payload && message.payload.type === "response";
}

/**
 * Read a string field off a payload.
 *
 * The payload union has fourteen members and only some of them carry `text` or
 * `title`, so a frame's payload is read by name rather than narrowed: the
 * alternative is a cast at every read, and the frame is JSON from a socket, where
 * the field can be missing or the wrong type whatever the declaration says.
 */
function stringField(payload: Message["payload"], key: string): string {
  for (const [name, value] of Object.entries(payload)) {
    if (name === key && typeof value === "string") return value;
  }
  return "";
}

/**
 * The quota a refusal names, or null when it names none.
 *
 * The shape is the contracts' own, and the reader is the contracts' too: the
 * socket carries JSON, so the payload is checked rather than trusted, and one
 * definition of the shape keeps the two ends from disagreeing about which
 * quotas exist.
 */
function quotaOf(payload: Message["payload"]): QuotaPayload | null {
  const record = payload as Record<string, unknown>;
  return readQuotaPayload(record["quota"]);
}

/** Decode one frame into the intent the provider executes. */
export function websocketIntent(message: SocketFrame | null | undefined): WsIntent {
  if (!message) return { kind: "ignore" };

  // The backend's own frames are not messages: the handshake and the
  // keep-alive say nothing about a conversation, and they are told apart here
  // so that nothing downstream has to.
  if (isTransportFrame(message)) return { kind: "ignore" };

  if (message.type === "status") {
    return {
      kind: "status",
      conversationId: message.conversation_id,
      text: stringField(message.payload, "text"),
    };
  }

  if (message.type === "title") {
    return {
      kind: "title",
      conversationId: message.conversation_id,
      title: stringField(message.payload, "title"),
    };
  }

  if (message.type === "ner") {
    return {
      kind: "ner",
      conversationId: message.conversation_id,
      queryId: message.query_id,
      ner: message.payload as NERPayload,
    };
  }

  if (message.type === "completed") {
    return {
      kind: "completed",
      conversationId: message.conversation_id,
      queryId: message.query_id,
      userId: message.user_id,
      // The turn's own account of itself, sent as it was persisted. Decoded
      // rather than asserted, for the same reason the stored one is: a backend
      // that predates the trace sends none, and the panel reads "no trace" as
      // "nothing to explain yet" rather than as a broken turn.
      trace: decodeTurnTrace("trace" in message.payload ? message.payload.trace : undefined),
    };
  }

  if (message.type === "graph") {
    return {
      kind: "graph",
      conversationId: message.conversation_id,
      queryId: message.query_id,
      graph: message.payload as GraphPayload,
    };
  }

  if (message.type === "edge") {
    return {
      kind: "edge",
      conversationId: message.conversation_id,
      queryId: message.query_id,
      edge: message.payload as EdgePayload,
    };
  }

  // Checked after graph/edge but before everything else: the marker arrives as a
  // text message and would otherwise be appended as an empty transcript entry.
  if (message.stream_end) {
    return {
      kind: "stream_end",
      conversationId: message.conversation_id,
      queryId: message.query_id,
    };
  }

  if (FAILURE_TYPES.includes(message.type)) {
    return {
      kind: "failure",
      conversationId: message.conversation_id,
      queryId: message.query_id,
      rateLimited: message.type === "rate_limit_error",
      quota: quotaOf(message.payload),
      message,
    };
  }

  return {
    kind: "append",
    conversationId: message.conversation_id,
    queryId: message.query_id,
    message: isLiveChunk(message) ? { ...message, streamed: true } : message,
  };
}
