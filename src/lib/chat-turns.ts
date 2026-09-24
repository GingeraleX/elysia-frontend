/**
 * The turns of a conversation, as the panel that explains a turn needs them.
 *
 * The reasoning panel reads a turn two ways: the plain pages explain it to the
 * reader, the owner's pages dissect it. Both need the turn's persisted trace
 * beside the frames the backend streamed while it worked — the trace survives a
 * reload, the frames do not, and a turn that has just finished has both.
 *
 * Collecting it twice meant two places to keep in step: a turn one page could
 * explain was one another could not, and the difference was invisible. So the
 * collection lives here, once.
 */

import {
  isReasoningEntry,
  isViewEnvironmentEntry,
  type Message,
  type ReasoningTextPayload,
} from "@/domain/chat";
import type { TurnTrace } from "@enviria/contracts";
import type { Conversation } from "@/components/types";

/** The frames the backend routes to the reasoning view. */
export type ChatEntryType = "reasoning" | "self_healing" | "view_environment";

/** One frame of a turn, with the kind the views dispatch on. */
export interface ChatTurnEntry {
  queryId: string;
  messageId: string;
  message: Message;
  entryType: ChatEntryType;
}

/** One turn of the conversation. */
export interface ChatTurn {
  queryId: string;
  /** The turn's position in the conversation, counting from zero. */
  index: number;
  /** What the turn persisted about itself. `null` while it is still running. */
  trace: TurnTrace | null;
  /** The frames the backend streamed while the turn worked. */
  entries: ChatTurnEntry[];
}

/** Everything the views read out of a conversation. */
export interface ConversationTurns {
  /** Every turn, oldest first. */
  turns: ChatTurn[];
  /** A turn reported a self-healing error. */
  hasSelfHealingErrors: boolean;
  /** Something in the conversation was written by a model, not by the backend. */
  hasModelReasoning: boolean;
  /** A turn is still running. */
  isStreaming: boolean;
}

/**
 * The turns of a conversation, oldest first.
 *
 * A conversation with no turns is not an error: the panel opens on one the
 * reader has just started. It gets an empty list and says so.
 */
export function collectTurns(conversation: Conversation | null | undefined): ConversationTurns {
  const turns: ChatTurn[] = [];
  let hasSelfHealingErrors = false;
  let hasModelReasoning = false;
  let isStreaming = false;

  const queries = Object.entries(conversation?.queries ?? {}).sort(
    (a, b) => a[1].index - b[1].index,
  );

  for (const [queryId, query] of queries) {
    // Live activity comes from the query's own state. It used to be read from
    // `message.streamed`, a field nothing ever set, so the pulse could never
    // fire.
    if (!query.finished) isStreaming = true;

    const entries: ChatTurnEntry[] = [];
    query.messages.forEach((message, index) => {
      const messageId = String(index);

      if (isReasoningEntry(message)) {
        entries.push({ queryId, messageId, message, entryType: "reasoning" });
        if ((message.payload as ReasoningTextPayload)?.metadata?.source === "model") {
          hasModelReasoning = true;
        }
      }
      if (message?.type === "self_healing_error") {
        entries.push({ queryId, messageId, message, entryType: "self_healing" });
        hasSelfHealingErrors = true;
      }
      // The environment preview is evidence, not prose: it belongs next to the
      // reasoning that refers to it, in the order the backend sent it — the
      // emission precedes the answer it explains.
      if (isViewEnvironmentEntry(message)) {
        entries.push({ queryId, messageId, message, entryType: "view_environment" });
      }
    });

    const trace = query.trace ?? null;
    // A turn whose provider exposed a chain of thought has model reasoning even
    // when the socket lines are long gone: the trace carries it.
    if (trace?.steps.some((step) => step.thinking_summary !== undefined)) hasModelReasoning = true;

    turns.push({ queryId, index: query.index, trace, entries });
  }

  return { turns, hasSelfHealingErrors, hasModelReasoning, isStreaming };
}

/**
 * The turn the panel is showing.
 *
 * The newest turn is the one a reader is almost always asking about, so it is
 * the one an unmade choice opens on. A choice the conversation no longer has —
 * a turn that was deleted, another conversation opened under the panel — falls
 * back to the newest rather than to nothing.
 */
export function selectedTurn(turns: readonly ChatTurn[], queryId: string | null): ChatTurn | null {
  if (turns.length === 0) return null;
  return turns.find((turn) => turn.queryId === queryId) ?? turns[turns.length - 1] ?? null;
}
