import { TreeUpdatePayload } from "@/app/components/types";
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
} from "@/app/types/displays";

export type Message = {
  type:
    | "result"
    | "self_healing_error"
    | "ner"
    | "title"
    | "user_prompt"
    | "error"
    | "tree_timeout_error"
    | "user_timeout_error"
    | "rate_limit_error"
    | "authentication_error"
    | "text"
    | "User"
    | "decision"
    | "status"
    | "completed"
    | "warning"
    | "tree_update"
    | "training_update"
    // 0.3 frontend contract: the flow view is drawn from these two instead of
    // tree_update. The Bun backend emits both, so the type has to know them
    // even though this renderer ignores them.
    | "graph"
    | "edge"
    | "suggestion";
  conversation_id: string;
  id: string;
  user_id: string;
  query_id: string;
  /** True while the backend is still appending to this message. */
  streamed?: boolean;
  payload:
    | ResultPayload
    | TextPayload
    | ErrorPayload
    | RateLimitPayload
    | ResponsePayload
    | TreeUpdatePayload
    | SuggestionPayload
    | UserPromptPayload
    | SelfHealingErrorPayload
    | MergedSelfHealingErrorPayload;
};

export type SelfHealingErrorPayload = {
  error_message: string;
  feedback: string;
};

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
    | "text_with_title";
  /* eslint-disable @typescript-eslint/no-explicit-any */
  metadata: any;
  objects:
    | TextPayload[]
    | SummaryPayload[]
    | CodePayload[]
    | TextWithCitationsPayload[];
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

  /* eslint-disable @typescript-eslint/no-explicit-any */
  metadata: any;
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
  metadata: any;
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

export type ErrorPayload = {
  error: string;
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
  };
  objects: TextObject[];
};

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
};
