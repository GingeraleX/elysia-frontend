/**
 * The conversation store: every transition over `Conversation[]`, as a pure
 * function of the list it is given.
 *
 * The provider used to hold twenty-five of these as `setConversations(prev =>
 * prev.map(...))` closures inside itself, which meant the only way to know what
 * a socket frame did to a conversation was to run one. Each transition here is
 * `(conversations, ...) => conversations`, so a test can assert the shape it
 * produces — and the provider is left with the part that needs React: reading
 * the previous state and writing the next one.
 *
 * Two rules are easy to break and are the reason this module exists at all:
 *
 *  - A transition must leave a conversation whose id does not match untouched,
 *    by identity, so the other conversations do not re-render.
 *  - A transition that finds no query must leave the conversation alone rather
 *    than create one: a frame can arrive for a turn a reload has not replayed.
 *
 * A third identity is implied by the first two and enforced by `mapIfChanged`:
 * when no conversation changes, the array itself comes back unchanged, so
 * React bails out of the `setState` instead of re-rendering every consumer of
 * the list — which a flooded socket (frames for turns that never loaded)
 * otherwise turns into "Maximum update depth exceeded".
 */

import { type Message, type Query } from "@/domain/chat";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { v4 as uuidv4 } from "uuid";
import { type Conversation, initialConversation } from "../../components/types";

/** Every collection name the app knows about, enabled in one go. */
export function allEnabled(names: readonly string[]): { [key: string]: boolean } {
  return names.reduce((acc, name) => ({ ...acc, [name]: true }), {});
}

/**
 * Apply an edit to each conversation, returning the same array when nothing
 * changed. Every id-targeted transition goes through here so a no-op frame
 * cannot disturb the list (see the module comment).
 */
function mapIfChanged(
  conversations: Conversation[],
  edit: (conversation: Conversation) => Conversation,
): Conversation[] {
  let changed = false;
  const next = conversations.map((conversation) => {
    const updated = edit(conversation);
    if (updated !== conversation) changed = true;
    return updated;
  });
  return changed ? next : conversations;
}

/** Replace one query on one conversation, leaving every other list item alone. */
function updateQuery(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  update: (query: Query) => Query,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) => {
    if (conversation.id !== conversationId) return conversation;
    const query = conversation.queries[queryId];
    if (!query) return conversation;
    return {
      ...conversation,
      queries: { ...conversation.queries, [queryId]: update(query) },
    };
  });
}

/** One conversation's status line, e.g. "Searching collections…" or "". */
export function withStatus(
  conversations: Conversation[],
  conversationId: string,
  status: string,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.id === conversationId ? { ...conversation, current: status } : conversation,
  );
}

/** Clear (or set) the status of every conversation at once. */
export function withAllStatuses(conversations: Conversation[], status: string): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.current === status ? conversation : { ...conversation, current: status },
  );
}

/** Rename one conversation in place; the preview map is updated separately. */
export function withName(
  conversations: Conversation[],
  conversationId: string,
  name: string,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.id === conversationId ? { ...conversation, name } : conversation,
  );
}

/**
 * Append messages to a turn's transcript.
 *
 * `appended` is reported rather than asserted: a frame for an unknown query is a
 * real case (a socket that outlived a reload), and the caller logs it instead of
 * the store throwing.
 */
export function appendMessages(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  messages: Message[],
): { conversations: Conversation[]; appended: boolean } {
  let appended = false;
  const next = conversations.map((conversation) => {
    if (conversation.id !== conversationId) return conversation;
    const query = conversation.queries[queryId];
    if (!query) return conversation;
    appended = true;
    return {
      ...conversation,
      initialized: true,
      queries: {
        ...conversation.queries,
        [queryId]: { ...query, messages: [...query.messages, ...messages] },
      },
    };
  });
  // Nothing matched, so nothing changed: hand back the same array (see above).
  return { conversations: appended ? next : conversations, appended };
}

/**
 * Add a loaded conversation to the list, unless it is already in it.
 *
 * The same conversation can be asked for twice — the address bar asks for it
 * and so does the sidebar — and two copies of one transcript would show it
 * twice. The unchanged list is handed back so React can bail out (see above).
 */
export function withConversation(
  conversations: Conversation[],
  conversation: Conversation,
): Conversation[] {
  if (conversations.some((existing) => existing.id === conversation.id)) return conversations;
  return [...conversations, conversation];
}

/** Replace the whole enabled-collection map, as the collections probe reports it. */
export function withEnabledCollections(
  conversations: Conversation[],
  conversationId: string,
  enabled: { [key: string]: boolean },
): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.id === conversationId
      ? { ...conversation, enabled_collections: enabled }
      : conversation,
  );
}

/** Flip one collection for one conversation. */
export function toggleCollection(
  conversations: Conversation[],
  conversationId: string,
  collectionId: string,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) => {
    if (conversation.id !== conversationId) return conversation;
    return {
      ...conversation,
      enabled_collections: {
        ...conversation.enabled_collections,
        [collectionId]: !conversation.enabled_collections[collectionId],
      },
    };
  });
}

/**
 * Enable or disable every collection the app knows about.
 *
 * The union of the conversation's remembered names and the current collection
 * list, not just the remembered ones: `enabled_collections` is seeded when the
 * conversation is built, so a collection imported afterwards was missing from
 * the map and "select all" left it untouched.
 */
export function applyAllCollections(
  conversations: Conversation[],
  conversationId: string,
  knownNames: readonly string[],
  enable: boolean,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) => {
    if (conversation.id !== conversationId) return conversation;
    const names = new Set([...Object.keys(conversation.enabled_collections ?? {}), ...knownNames]);
    return {
      ...conversation,
      enabled_collections: Object.fromEntries([...names].map((name) => [name, enable])),
    };
  });
}

/**
 * Seed the collection map of any conversation that has none.
 *
 * The map is built from whatever exists now, so a conversation created while the
 * collection probe was still running gets its names as soon as it answers.
 */
export function withSeededCollections(
  conversations: Conversation[],
  names: readonly string[],
): Conversation[] {
  return mapIfChanged(conversations, (conversation) => {
    if (
      !conversation.enabled_collections ||
      Object.keys(conversation.enabled_collections).length === 0
    ) {
      return { ...conversation, enabled_collections: allEnabled(names) };
    }
    return conversation;
  });
}

/** Store the turn's available graph, keeping it out of the transcript. */
export function withGraph(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  graph: GraphPayload,
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({ ...query, graph }));
}

/**
 * Append a traversal hop.
 *
 * Only the first edge of a turn carries reset semantics — it starts the traversal
 * fresh — and every later hop appends.
 */
export function withEdge(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  edge: EdgePayload,
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({
    ...query,
    edges: edge.reset_tree ? [edge] : [...(query.edges ?? []), edge],
  }));
}

/** Add a turn to a conversation. */
export function withQuery(
  conversations: Conversation[],
  conversationId: string,
  query: Query,
): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.id === conversationId
      ? { ...conversation, queries: { ...conversation.queries, [query.id]: query } }
      : conversation,
  );
}

/** Drop the live flag from every message in a turn. */
function settle(messages: Message[]): Message[] {
  return messages.map((message) => (message.streamed ? { ...message, streamed: false } : message));
}

/**
 * Close a turn, with what it recorded about itself.
 *
 * `finished` is set here rather than by the stream marker, because a turn that
 * dies mid-answer never sends one — this is the safety net. Settling the whole
 * transcript also clears a stale flag on messages adopted from persistence.
 *
 * The trace arrives with the completion, so the turn is explainable the moment
 * it ends. A turn that ended in failure carries none, and null leaves whatever
 * it already had rather than erasing it.
 */
export function withFinished(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  endedAt: Date,
  trace: TurnTrace | null,
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({
    ...query,
    finished: true,
    query_end: endedAt,
    messages: settle(query.messages),
    ...(trace ? { trace } : {}),
  }));
}

/**
 * Close the answer stream early, on the backend's `stream_end` marker.
 *
 * The answer text is complete at that point even though the turn is not: title,
 * audit and persistence still run and the turn's `completed` arrives later.
 * Waiting for it kept the streaming affordance alive over an answer that had
 * stopped growing.
 */
export function withStreamEnded(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  endedAt: Date,
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({
    ...query,
    query_end: endedAt,
    messages: settle(query.messages),
  }));
}

export function withNER(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  ner: Query["NER"],
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({ ...query, NER: ner }));
}

/** Set or clear a turn's feedback. `null` clears it, which is what a retraction does. */
export function withFeedback(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
  feedback: number | null,
): Conversation[] {
  return updateQuery(conversations, conversationId, queryId, (query) => ({ ...query, feedback }));
}

/** Mark one conversation as failed. */
export function withError(conversations: Conversation[], conversationId: string): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.id === conversationId ? { ...conversation, error: true } : conversation,
  );
}

/** Mark every conversation as failed, for a session-level failure. */
export function withAllErrors(conversations: Conversation[]): Conversation[] {
  return mapIfChanged(conversations, (conversation) =>
    conversation.error ? conversation : { ...conversation, error: true },
  );
}

/**
 * Whether a conversation holds this turn.
 *
 * A socket can outlive the transcript it refers to: after a reload, a frame can
 * arrive for a turn that was never replayed. Asking the backend for its
 * follow-up questions then buys an error for a card that has nowhere to render,
 * so callers check first instead of relying on the append's no-op.
 */
export function hasQuery(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
): boolean {
  return conversations.some(
    (conversation) =>
      conversation.id === conversationId && conversation.queries[queryId] !== undefined,
  );
}

/** The next index for a turn: one past the highest one already stored. */
export function nextQueryIndex(
  conversations: Conversation[],
  conversationId: string,
  queryId: string,
): number {
  const conversation = conversations.find((c) => c.id === conversationId);
  return conversation?.queries[queryId]?.index ?? Object.keys(conversation?.queries ?? {}).length;
}

/**
 * Build the turn a prompt opens.
 *
 * The turn carries a synthetic "User" message as its first transcript entry: the
 * backend echoes the prompt back in later frames, but the question has to be on
 * screen the moment it is asked.
 */
export function buildQuery(args: {
  conversationId: string;
  prompt: string;
  queryId: string;
  userId: string;
  conversations: Conversation[];
  messages?: Message[];
  index?: number;
}): Query {
  const userMessage: Message = {
    type: "User",
    id: uuidv4(),
    query_id: args.queryId,
    conversation_id: args.conversationId,
    user_id: args.userId,
    payload: {
      type: "text",
      metadata: {},
      code: { language: "", title: "", text: "" },
      objects: [args.prompt],
    },
  };

  return {
    id: args.queryId,
    query: args.prompt,
    finished: false,
    query_start: new Date(),
    query_end: null,
    feedback: null,
    NER: null,
    index: args.index ?? nextQueryIndex(args.conversations, args.conversationId, args.queryId),
    messages: [userMessage, ...(args.messages ?? [])],
  };
}

/**
 * The conversation a new chat opens.
 *
 * `initialConversation` carries the defaults — an empty query map, an inert
 * status, `initialized: false` — and the graph arrives from `/init/tree`, so the
 * flow view has something to draw before the first turn routes.
 */
export function draftConversation(args: {
  id: string;
  graph: GraphPayload;
  presetId: string | undefined;
  collectionNames: readonly string[];
  timestamp: Date;
}): Conversation {
  return {
    ...initialConversation,
    id: args.id,
    timestamp: args.timestamp,
    graph: args.graph,
    preset_id: args.presetId ?? "canonical",
    // Spreading `initialConversation` copies its references, and one shared query
    // map between two drafts is a trap waiting for the first in-place write.
    queries: {},
    enabled_collections: allEnabled(args.collectionNames),
  };
}

/**
 * What a feedback click should do.
 *
 * Clicking the rating a turn already carries retracts it: the same button is
 * both "agree" and "undo", which is why the comparison is on the stored value
 * rather than on the button's sign.
 */
export function feedbackAction(current: number | null, next: number): "retract" | "set" {
  return current === next ? "retract" : "set";
}

/**
 * The suggestion message a turn receives once its answer is complete.
 *
 * Built here rather than at the call site because the payload shape is the
 * contract `lastSuggestions` reads back: `suggestions` is what renders, and
 * `error` is carried so a failed generation still shows an explanation.
 */
export function buildSuggestionMessage(args: {
  conversationId: string;
  queryId: string;
  userId: string;
  suggestions: string[];
  error: string;
}): Message {
  return {
    type: "suggestion",
    id: uuidv4(),
    conversation_id: args.conversationId,
    query_id: args.queryId,
    user_id: args.userId,
    payload: { error: args.error, suggestions: args.suggestions },
  };
}

/**
 * The enabled collection names of the active conversation.
 *
 * Read from the current conversation only. Taking them from every conversation
 * produced duplicates whenever two conversations shared a collection, and the
 * backend's BM25 query then searched the same class twice.
 */
export function enabledCollections(
  conversations: Conversation[],
  currentConversationId: string | null,
): string[] {
  const current = conversations.find((c) => c.id === currentConversationId);
  if (!current) return [];
  return Object.entries(current.enabled_collections || {})
    .filter(([, enabled]) => enabled === true)
    .map(([name]) => name);
}

/**
 * The suggestion list of the active conversation.
 *
 * Read from the turn's transcript rather than kept alongside it: the suggestions
 * arrive as a normal message, so there is exactly one copy of them and a reload
 * that replays the transcript gets them back for free.
 */
export function lastSuggestions(
  conversations: Conversation[],
  currentConversationId: string | null,
): string[] {
  const conversation = conversations.find((c) => c.id === currentConversationId);
  if (!conversation) return [];
  const messages = Object.values(conversation.queries).flatMap((query) => query.messages);
  const last = [...messages].reverse().find((message) => message.type === "suggestion");
  const payload = last?.payload as { suggestions?: string[] } | undefined;
  return payload?.suggestions ?? [];
}
