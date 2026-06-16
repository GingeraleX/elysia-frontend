import type { EdgePayload, GraphPayload, QuotaPayload, TurnTrace } from "@enviria/contracts";
import {
  TicketPayload,
  SingleMessagePayload,
  ThreadPayload,
  ProductPayload,
  AggregationPayload,
  DocumentPayload,
  BarPayload,
  ScatterOrLinePayload,
  HistogramPayload,
} from "@/domain/displays";

/** Fields carried alongside a result payload. Loose by design: the displays read
 *  a handful of well-known keys (title, collection_name, code) and raw Weaviate
 *  records add their own. */
/** The single payload a display hands to the result view. Displays pass their own
 *  shape; the view reads the Weaviate object id and nothing else. */
export interface ResultViewPayload {
  uuid?: string;
}

export interface ChatPayloadMetadata {
  title?: string;
  collection_name?: string;
  code?: { text?: string; language?: string };
  [key: string]: unknown;
}

/**
 * Every `type` a message carries, in one place.
 *
 * This is a tuple rather than an inline union so the validator at the persisted
 * transcript boundary can read it: `isMessageType` narrows an unknown `type`
 * against exactly this set, which makes the list the single source and the
 * `MessageType` union a derivation of it. A type added here reaches both.
 */
export const MESSAGE_TYPES = [
  "result",
  "self_healing_error",
  "ner",
  "title",
  "user_prompt",
  "error",
  "tree_timeout_error",
  "user_timeout_error",
  "rate_limit_error",
  "authentication_error",
  "text",
  "User",
  "decision",
  "status",
  "completed",
  // The reader stopped the turn before it answered. A card in the transcript,
  // not a failure: the `completed` behind it is what ends the turn.
  "stopped",
  "warning",
  "training_update",
  // Flow-view protocol: the backend emits the available `graph` once per turn
  // and one `edge` per hop. ConversationContext routes both to the query's
  // graph/edge state and never into the transcript, so the renderer ignores them.
  "graph",
  "edge",
  // The reasoning view's evidence of what the tool returned. Like graph/edge
  // it is routed to the reasoning panel and never into the transcript.
  "view_environment",
  "suggestion",
] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

const MESSAGE_TYPE_SET: ReadonlySet<string> = new Set<string>(MESSAGE_TYPES);

/** True when `value` is one of the types the renderer knows how to dispatch. */
export function isMessageType(value: unknown): value is MessageType {
  return typeof value === "string" && MESSAGE_TYPE_SET.has(value);
}

/**
 * One entry of a persisted transcript.
 *
 * The backend persists a turn in the compact role format — `{ role, content,
 * query_id }`, plus the flow snapshot the turn routed — and that is the shape
 * every persisted conversation carries. A full `Message` is the older shape:
 * conversations saved before the role format still carry one, and the replay
 * reader understands both.
 *
 * The entry stays open on purpose: a role turn and a message carry different
 * fields, and each reader narrows on the ones it needs.
 */
export type RebuildEntry = {
  role?: string;
  content?: string;
  query_id?: string;
  [key: string]: unknown;
};

export type Message = {
  type: MessageType;
  conversation_id: string;
  id: string;
  user_id: string;
  query_id: string;
  /** True while the backend is still appending to this message. */
  streamed?: boolean;
  /**
   * Stream identity, adopted from upstream's streamed-chunk protocol.
   *
   * `stream_id` is the turn's query id, so a chunk can be attributed to the
   * stream it belongs to even if two turns interleave; `stream_index` is a
   * monotonic counter over the turn's answer chunks, so a gap is detectable.
   */
  stream_id?: string;
  stream_index?: number;
  /**
   * End-of-stream marker: the answer text is complete even though the turn is
   * not (title, audit and persistence still run). It carries no text and is
   * never rendered; ConversationContext uses it to finalize the stream.
   */
  stream_end?: boolean;
  payload:
    | ResultPayload
    | TextPayload
    | ErrorPayload
    | RateLimitPayload
    | ResponsePayload
    | GraphPayload
    | EdgePayload
    | ViewEnvironmentPayload
    | SuggestionPayload
    | UserPromptPayload
    | SelfHealingErrorPayload
    | MergedSelfHealingErrorPayload
    // The backend's own housekeeping frames. `websocketIntent` routes both, and
    // the renderer highlights the entities from `ner`, but neither was in the
    // union — so a title/ner frame was unrepresentable and the `ner` branch had
    // to assert the payload instead of narrowing it.
    | TitlePayload
    | NERPayload
    | CompletedPayload
    // The backend's thinking lines: a text message whose payload carries the
    // reasoning flag and the segments the tool produced. The union was missing
    // it, so every reader of a thinking line had to assert the payload rather
    // than narrow it — and a line the backend really sends was unrepresentable.
    | ReasoningTextPayload;
};

/**
 * The backend's own frames: the handshake and the keep-alive.
 *
 * They are not messages: they carry no conversation, no turn and no payload,
 * which is why they are not in `MESSAGE_TYPES` — a persisted transcript can
 * never contain one. The socket hands them over as they arrive, and the frame
 * decoder is what tells them apart from a message.
 */
export const TRANSPORT_FRAME_TYPES = ["connected", "heartbeat"] as const;

export type TransportFrameType = (typeof TRANSPORT_FRAME_TYPES)[number];

/** A frame the socket delivers that is not a message. */
export type TransportFrame = {
  type: TransportFrameType;
  /** The handshake reports the server's state; the keep-alive carries nothing. */
  status?: string;
};

/** What the socket hands over: a message, or one of the backend's own frames. */
export type SocketFrame = Message | TransportFrame;

export type SelfHealingErrorPayload = {
  error_message: string;
  feedback: string;
};

/**
 * A preview of the records a tool actually returned, as upstream's
 * `ViewEnvironment` update carries it.
 *
 * The array shape is the one the backend sends (`tool_names`, `metadata_keys`,
 * `metadata_values`); upstream's own frontend type declares singular
 * `tool_name`/`metadata_key` fields the Python object never emits, so it is
 * deliberately not copied here.
 */
// The payload shape lives in the shared contract package, which the backend
// validates against, so the two sides cannot drift. Re-exported here because
// this module is where the frontend imports its chat types from.
import type { ViewEnvironmentPayload } from "@enviria/contracts";
export type { ViewEnvironmentPayload };

export type MergedSelfHealingErrorPayload = {
  type: "merged_self_healing_errors";
  payloads: SelfHealingErrorPayload[];
  latest: SelfHealingErrorPayload;
};

export type NERPayload = {
  text: string;
  entity_spans: [number, number][];
  noun_spans: [number, number][];
};

export type TitlePayload = {
  title: string;
  error: string;
};

/**
 * What the terminal frame of a turn carries.
 *
 * The trace is the turn's own account of itself, sent as it is persisted so the
 * reasoning panel can explain the turn the moment it ends. It is optional
 * because a turn that ended in failure never recorded one, and a backend that
 * predates the trace sends none.
 */
export type CompletedPayload = {
  error: string;
  trace?: TurnTrace;
};

export type UserPromptPayload = {
  prompt: string;
};

export type SuggestionPayload = {
  error: string;
  suggestions: string[];
};

export type RateLimitPayload = {
  text: string;
  reset_time: string;
  time_left: { hours: number; minutes: number; seconds: number };
};

export type ResponsePayload = {
  type:
    | "response"
    | "summary"
    | "code"
    | "text_with_citations"
    | "text_with_title"
    // End of the answer stream (upstream's `end` chunk). It carries no text and
    // is never rendered: ConversationContext sees `stream_end` and closes the
    // stream before the payload is ever classified.
    | "end";

  metadata: ChatPayloadMetadata | null;
  objects: TextPayload[] | SummaryPayload[] | CodePayload[] | TextWithCitationsPayload[];
};

export type ResultPayload = {
  type:
    | "text"
    | "ticket"
    | "message"
    | "conversation"
    | "product"
    | "ecommerce"
    | "generic"
    | "table"
    | "aggregation"
    | "mapped"
    | "document"
    | "bar_chart"
    | "histogram_chart"
    | "scatter_or_line_chart"
    | "chart";

  metadata: ChatPayloadMetadata | null;
  code: CodePayload | null;
  objects:
    | string[]
    | TicketPayload[]
    | SingleMessagePayload[]
    | ThreadPayload[]
    | ProductPayload[]
    | { [key: string]: string }[]
    | AggregationPayload[]
    | DocumentPayload[]
    | BarPayload[]
    | ScatterOrLinePayload[]
    | HistogramPayload[];
};

/** Number of records carried by a result payload, 0 when it has none. */
export const countResultObjects = (payload: ResultPayload): number =>
  Array.isArray(payload?.objects) ? payload.objects.length : 0;

export type TextWithCitationsPayload = {
  text: string;
  ref_ids: string[];
};

export type CodeMetadata = {
  metadata: ChatPayloadMetadata | null;
  code: CodePayload;
};

export type CodePayload = {
  language: string;
  title: string;
  text: string;
};

export type SummaryPayload = {
  text: string;
  title: string;
};

/**
 * The payload of a failure frame.
 *
 * `quota` is present when the failure was a refusal by a quota rather than an
 * ordinary error: the limit, the moment it comes back and which counter
 * tripped. It is the contracts' own shape, so the two ends cannot disagree
 * about which quotas exist — and the reader that opens the upgrade dialog
 * needs the quota as data, not as a sentence to take apart.
 */
export type ErrorPayload = {
  error: string;
  quota?: QuotaPayload;
};

export type TextPayload = {
  text: string;
};

/** One text segment with the references it cites, as the 0.3 frontend sends it. */
export type TextObject = {
  text: string;
  ref_ids?: string[];
};

/**
 * A thinking entry: a text message whose metadata is flagged `reasoning`.
 *
 * Kept apart from `TextPayload` on purpose. The chat renderer's payload carries
 * one `text` per object and is joined into the answer; a reasoning payload
 * carries `objects` and a metadata bag describing which tool produced it, and
 * only the reasoning panel reads it.
 */
export type ReasoningTextPayload = {
  type?: string;
  metadata?: {
    reasoning?: boolean;
    tool_name?: string;
    title?: string | null;
    /**
     * Who wrote this entry. `system` is the backend's own localized trace text
     * (the tool and routing phases); `model` is raw text produced by the model.
     * Absent on entries persisted before the distinction existed — those were
     * all system text, so the panel treats a missing value as `system`.
     */
    source?: "system" | "model";
  };
  objects: TextObject[];
};

/**
 * The single reasoning-entry predicate.
 *
 * A thinking entry is a `text` message whose payload metadata is flagged
 * `reasoning`. The reasoning panel collects exactly these and the chat renderer
 * excludes exactly these; both used to inline the same check and could drift,
 * so this is the one place that decides.
 */
export const isReasoningEntry = (message: Message | null | undefined): boolean =>
  message?.type === "text" &&
  (message.payload as ReasoningTextPayload)?.metadata?.reasoning === true;

/** The reasoning view's environment preview: not a transcript entry. */
export const isViewEnvironmentEntry = (message: Message | null | undefined): boolean =>
  message?.type === "view_environment";

/**
 * Whether the turn's latest hop is the Silkode tool node: the ERP read is in
 * flight. Edges are emitted before the tool runs, and the answer leaf is a
 * different node (`silkode_text_response`), so while the last edge targets the
 * tool the chat holds a table-shaped skeleton. The deterministic ERP answer
 * arrives as one complete frame, so the pending-fence skeleton never runs for
 * it — without this the table lands all at once and the thread jumps.
 */
export const isErpReadInFlight = (edges: EdgePayload[] | undefined): boolean =>
  edges?.[edges.length - 1]?.to === "silkode";

export type Query = {
  id: string;
  query: string;
  messages: Message[];
  finished: boolean;
  query_start: Date;
  query_end: Date | null;
  feedback: number | null; // -1, 0 , +1
  NER: NERPayload | null;
  index: number;
  /**
   * The flow view for this turn, kept out of `messages` on purpose: `graph` is
   * the available graph the backend emitted once, `edges` are the traversal hops
   * it took (each carrying its reasoning). Both are optional, so a turn that has
   * not routed yet — or a transcript saved before this protocol — renders chat
   * normally with an empty flow view.
   */
  graph?: GraphPayload | null;
  edges?: EdgePayload[];
  /**
   * The turn's structured trace: what was chosen, what was retrieved, how long
   * each step took. Persisted beside the flow view, so the reasoning view can
   * explain a turn that happened before the reload. Absent for a turn saved
   * before the trace existed.
   */
  trace?: TurnTrace | null;
};
