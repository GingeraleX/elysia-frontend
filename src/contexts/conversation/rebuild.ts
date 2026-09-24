/**
 * Replaying a persisted transcript.
 *
 * The backend stores a conversation as a compact list — `{ role, content,
 * query_id }` per turn, plus the flow snapshot each assistant turn routed. That
 * is not what the UI renders, which is a list of `Message` objects grouped into
 * turns, so a reload has to rebuild both: the transcript *and* the flow view.
 *
 * The conversion is the only place the older shape is understood. It is also the
 * only place a reloaded conversation can silently lose its flow picture, because
 * the graph is attached to the turn by query id and a mismatch is not an error —
 * the canvas simply draws nothing.
 */

import { type Message, type Query, type RebuildEntry, type UserPromptPayload } from "@/domain/chat";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { v4 as uuidv4 } from "uuid";
import { decodeTurnTrace } from "@/lib/trace";
import { type Conversation } from "../../components/types";
import { allEnabled, buildQuery } from "./store";

/**
 * What one assistant turn persisted: the flow it drew, and the trace that
 * explains it.
 *
 * Both live on the same turn, so they are read from the same entry in one
 * pass — a second map would mean walking the transcript twice to learn about
 * one turn.
 */
export interface RebuildFlow {
  graph?: GraphPayload;
  edges?: EdgePayload[];
  preset_id?: string;
  trace?: TurnTrace;
}

/**
 * True when the stored transcript is in the role format rather than Message[].
 *
 * Both shapes are still in the database: conversations saved before this build
 * carry `type`, conversations saved after it carry `role`.
 */
export function isRoleFormat(rebuild: readonly RebuildEntry[]): boolean {
  return rebuild.length > 0 && rebuild[0]?.role != null;
}

/**
 * Turn a persisted transcript into the messages the renderer understands.
 *
 * An assistant turn becomes two messages — the answer, then a `completed`
 * marker — because the feedback buttons and the reasoning pulse key off the
 * marker rather than off the answer. A message list in the old shape is passed
 * through untouched.
 */
export function normaliseRebuild(
  rebuild: readonly RebuildEntry[],
  conversationId: string,
  userId: string,
): Message[] {
  if (!isRoleFormat(rebuild)) return rebuild as Message[];

  const messages: Message[] = [];
  for (const entry of rebuild) {
    const queryId: string = entry.query_id ?? uuidv4();
    if (entry.role === "user") {
      messages.push({
        type: "user_prompt",
        id: uuidv4(),
        conversation_id: conversationId,
        query_id: queryId,
        user_id: userId,
        payload: { prompt: entry.content ?? "" } satisfies UserPromptPayload,
      });
    } else if (entry.role === "assistant") {
      messages.push({
        type: "text",
        id: uuidv4(),
        conversation_id: conversationId,
        query_id: queryId,
        user_id: userId,
        payload: {
          type: "response",
          metadata: {},
          objects: [{ text: entry.content ?? "" }],
        },
      });
      // Mark as finished so the feedback buttons render.
      messages.push({
        type: "completed",
        id: uuidv4(),
        conversation_id: conversationId,
        query_id: queryId,
        user_id: userId,
        payload: { error: "" },
      });
    }
  }
  return messages;
}

/**
 * The flow and the trace per query id.
 *
 * Read from the raw entries rather than the normalised messages: the normaliser
 * drops everything that is not a role, and the graph and the trace live on the
 * assistant turn they belong to.
 */
export function flowByQuery(rebuild: readonly RebuildEntry[]): Map<string, RebuildFlow> {
  const flows = new Map<string, RebuildFlow>();
  for (const entry of rebuild) {
    if (entry?.role === "assistant" && typeof entry.query_id === "string") {
      // The trace is decoded, not asserted: a conversation saved before the
      // trace existed has none, and one from a newer backend may carry a shape
      // this reader does not know. Both read as "no trace".
      const trace = decodeTurnTrace(entry.trace);
      flows.set(entry.query_id, {
        graph: entry.graph as GraphPayload | undefined,
        edges: entry.edges as EdgePayload[] | undefined,
        preset_id: entry.preset_id as string | undefined,
        ...(trace ? { trace } : {}),
      });
    }
  }
  return flows;
}

/**
 * The graph and preset of the most recent turn that routed.
 *
 * Used as the fallback when `/init/tree` cannot answer: a reload should still
 * draw the picture the conversation had, even if it is the second-best one.
 */
export function lastFlow(flows: Map<string, RebuildFlow>): {
  graph: GraphPayload | null;
  presetId: string;
} {
  let graph: GraphPayload | null = null;
  let presetId = "canonical";
  for (const flow of flows.values()) {
    if (flow.graph) graph = flow.graph;
    if (flow.preset_id) presetId = flow.preset_id;
  }
  return { graph, presetId };
}

/** The user turns of a replayed transcript, in order. */
export function userTurns(messages: readonly Message[]): Message[] {
  return messages.filter((message) => {
    if (message == null || message.type !== "user_prompt") return false;
    // `in` narrows the payload union rather than asserting it: a frame typed
    // `user_prompt` can still carry a payload without a prompt.
    return "prompt" in message.payload && typeof message.payload.prompt === "string";
  });
}

/**
 * The turns of a replayed conversation, with their flow snapshots attached.
 *
 * The index comes from the replay order rather than from the store's counter: a
 * reloaded conversation is built while it is still absent from the list, so
 * every lookup would answer zero and the flow view would draw its turns in
 * insertion order by accident rather than by design.
 *
 * `votes` are the ratings the reader cast on these turns. They are stored with
 * the turn, so a reloaded turn carries them again: a vote the reader cannot
 * see is a vote they are not sure they cast.
 */
export function rebuildQueries(
  messages: readonly Message[],
  flows: Map<string, RebuildFlow>,
  conversationId: string,
  userId: string,
  votes: Readonly<Record<string, number>> = {},
): { [queryId: string]: Query } {
  const queries: { [queryId: string]: Query } = {};
  let index = 0;
  for (const message of userTurns(messages)) {
    const payload = message.payload as UserPromptPayload;
    const flow = flows.get(message.query_id);
    const built = buildQuery({
      conversationId,
      prompt: payload.prompt,
      queryId: message.query_id,
      userId,
      conversations: [],
    });
    queries[message.query_id] = {
      ...built,
      index: index++,
      graph: flow?.graph ?? null,
      edges: flow?.edges ?? [],
      // The trace rides with the flow: one pass over the transcript gives the
      // turn both, so the reasoning view can explain a reloaded turn.
      trace: flow?.trace ?? null,
      // Zero is a rating ("disliked"), not the absence of one, so the vote is
      // read as it is stored.
      feedback: votes[message.query_id] ?? null,
    };
  }
  return queries;
}

/**
 * The conversation a replayed transcript becomes.
 *
 * The graph falls back from the freshly fetched canonical tree to the newest
 * snapshot the transcript persisted: a reload must still draw the picture the
 * conversation had even when `/init/tree` cannot answer, and the second-best
 * graph is better than an empty canvas.
 */
export function replayedConversation(args: {
  id: string;
  name: string;
  timestamp: Date;
  collectionNames: readonly string[];
  queries: { [queryId: string]: Query };
  canonicalGraph: GraphPayload | null;
  canonicalPresetId: string | undefined;
  fallback: { graph: GraphPayload | null; presetId: string };
}): Conversation {
  return {
    enabled_collections: allEnabled(args.collectionNames),
    id: args.id,
    name: args.name,
    graph: args.canonicalGraph ?? args.fallback.graph,
    preset_id: args.canonicalPresetId ?? args.fallback.presetId,
    queries: args.queries,
    current: "",
    initialized: true,
    error: false,
    timestamp: args.timestamp,
  };
}

/** One step of the replay loop. */
export type ReplayStep =
  /** A completed turn: finish it, but do not ask for suggestions for history. */
  | { kind: "finish"; conversationId: string; queryId: string }
  /** Anything else the socket handler knows how to route. */
  | { kind: "handle"; message: Message };

/**
 * How to replay a replayed transcript.
 *
 * `status` frames are skipped on purpose: replaying them would leave a finished
 * conversation showing "Processing…" until something else cleared it.
 */
export function replaySteps(messages: readonly Message[]): ReplayStep[] {
  const steps: ReplayStep[] = [];
  for (const message of messages) {
    if (message.type === "completed") {
      steps.push({
        kind: "finish",
        conversationId: message.conversation_id,
        queryId: message.query_id,
      });
    } else if (message.type !== "status") {
      steps.push({ kind: "handle", message });
    }
  }
  return steps;
}
