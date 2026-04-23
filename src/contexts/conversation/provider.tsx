"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Conversation } from "../../components/types";

import { NERPayload, SuggestionPayload, Message } from "@/domain/chat";
import {
  GraphInitPayload,
  SavedConversationPayload,
  ConversationPayload,
  SavedTreeData,
} from "@/domain/payloads";
import type { EdgePayload, GraphPayload } from "@enviria/contracts";
import { v4 as uuidv4 } from "uuid";
import { CollectionContext } from "../collection-context";
import { SessionContext } from "../session-context";
import { useQueryClient } from "@tanstack/react-query";
import { useAddFeedback, useRemoveFeedback } from "@/lib/queries/feedback";
import {
  conversationQuery,
  initializeGraphQuery,
  savedConversationsQuery,
  useDeleteConversation,
  useSaveConversation,
} from "@/lib/queries/conversations";
import { getSuggestions } from "@/lib/api/get-suggestions";
import { RouterContext } from "../router-context";
import { useLocalization } from "../localization-context";
import { usePathname, useSearchParams } from "next/navigation";
import { isAppPathname } from "@/lib/i18n/paths";
import { type RebuildEntry } from "@/lib/flow-graph";
import { ConversationContext } from "./context";
import {
  appendMessages,
  applyAllCollections,
  buildQuery,
  buildSuggestionMessage,
  draftConversation,
  feedbackAction,
  enabledCollections,
  lastSuggestions,
  toggleCollection,
  withAllErrors,
  withAllStatuses,
  withEdge,
  withEnabledCollections,
  withError,
  withFeedback,
  withFinished,
  withGraph,
  withNER,
  withName,
  withQuery,
  withSeededCollections,
  withStatus,
  withStreamEnded,
} from "./store";
import { collectTrees } from "./trees";
import { resolveSelection } from "./selection";
import { websocketIntent } from "./websocket";
import {
  flowByQuery,
  lastFlow,
  normaliseRebuild,
  rebuildQueries,
  replaySteps,
  replayedConversation,
} from "./rebuild";

/**
 * The conversation provider: the React half of the conversation state.
 *
 * Everything that decides *what* changes lives in the sibling modules — the
 * transitions in `store`, the frame decoder in `websocket`, the replay in
 * `rebuild`, the sidebar list in `trees`, the URL reconciliation in `selection`.
 * What is left here is the part that needs a component: hooks, refs, the query
 * cache, and the four effects that decide when to load.
 */

export const ConversationProvider = ({ children }: { children: React.ReactNode }) => {
  const { collections } = useContext(CollectionContext);
  // Conversation data goes through the shared query cache, so deleting or
  // renaming a conversation invalidates the same key a reader would prefetch.
  const queryClient = useQueryClient();
  const saveConversation = useSaveConversation();
  const deleteConversation = useDeleteConversation();
  const addFeedback = useAddFeedback();
  const removeFeedback = useRemoveFeedback();
  const { id, enableRateLimitDialog, initialized, fetchConversationFlag } =
    useContext(SessionContext);

  const { changePage, currentPage } = useContext(RouterContext);
  // Suggestions follow the UI language — sent to /util/follow_up_suggestions
  const { prefs } = useLocalization();

  const searchParams = useSearchParams();
  const pathname = usePathname();

  const initial_ref = useRef<boolean>(false);
  // When true, the URL-sync effect skips one cycle (programmatic selection in progress)
  const programmaticSelectRef = useRef<boolean>(false);
  // Mutex: prevents concurrent executions of loadConversationsFromDB
  const loadingConvLockRef = useRef<boolean>(false);
  // Skip the [fetchConversationFlag] effect on initial mount
  // (initial load is handled exclusively by the [id, initialized] effect)
  const convFlagMountedRef = useRef<boolean>(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationPreviews, setConversationPreviews] = useState<{
    [key: string]: SavedTreeData;
  }>({});
  const [currentConversation, setCurrentConversation] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [creatingNewConversation, setCreatingNewConversation] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);

  const getInitialGraph = async (user_id: string, conversation_id: string) => {
    if (user_id === "") return null;
    // Send the UI language so the graph's node names localize like the socket
    // statuses do; the backend falls back to the browser default.
    const data: GraphInitPayload = await queryClient.fetchQuery(
      initializeGraphQuery(user_id, conversation_id, prefs.language),
    );
    return data;
  };

  const loadConversationsFromDB = async () => {
    if (!id) return;
    // Mutex: if a load is already in progress, skip this call
    if (loadingConvLockRef.current) return;
    loadingConvLockRef.current = true;

    setLoadingConversations(true);
    const data: SavedConversationPayload = await queryClient.fetchQuery(
      savedConversationsQuery(id || ""),
    );

    const { trees, hasConversations, stale } = collectTrees(data);
    // Older duplicates accumulate when the app loaded while Weaviate was empty
    // and auto-created a conversation each time. Keep the newest, delete the rest.
    for (const conversationId of stale) {
      deleteConversation.mutate({ userId: id || "", conversationId }); // fire-and-forget
    }

    for (const [key, value] of Object.entries(trees)) {
      setConversationPreviews((prev) => ({ ...prev, [key]: value }));
    }

    setLoadingConversations(false);
    loadingConvLockRef.current = false;

    // Only auto-create if no conversations were found
    // (mutex above ensures this runs at most once at a time)
    if (!hasConversations) {
      await startNewConversation();
    }
  };

  const retrieveConversation = async (
    conversationId: string,
    conversationName: string,
    timestamp: Date,
  ) => {
    setLoadingConversation(true);
    try {
      const conversation = conversations.find((c) => c.id === conversationId);
      if (conversation) {
        setCurrentConversation(conversationId);
      } else {
        const data: ConversationPayload = await queryClient.fetchQuery(
          conversationQuery(id || "", conversationId),
        );
        setCreatingNewConversation(true);
        try {
          const userId = id || "";
          const graphData = await getInitialGraph(userId, conversationId);

          // Rebuild the transcript and the flow view from the persisted turns.
          const rawRebuild: RebuildEntry[] = data.rebuild ?? [];
          const transcript = normaliseRebuild(rawRebuild, conversationId, userId);
          const flows = flowByQuery(rawRebuild);
          const last = lastFlow(flows);

          const newConversation = replayedConversation({
            id: conversationId,
            name: conversationName,
            timestamp,
            collectionNames: (collections ?? []).map((collection) => collection.name),
            queries: rebuildQueries(transcript, flows, conversationId, userId),
            canonicalGraph: graphData?.graph ?? null,
            canonicalPresetId: graphData?.preset_id,
            fallback: last,
          });

          setConversations((prevConversations) => [...prevConversations, newConversation]);

          // 'completed' → finishQuery only (no suggestion API calls for history).
          // 'status'    → skipped, so a finished conversation never says "Processing…".
          for (const step of replaySteps(transcript)) {
            try {
              if (step.kind === "finish") {
                finishQuery(step.conversationId, step.queryId);
              } else {
                handleWebsocketMessage(step.message);
              }
            } catch {
              /* malformed message — skip */
            }
          }
        } finally {
          setCreatingNewConversation(false);
        }
      }
    } catch (err) {
      if (process.env.NODE_ENV === "development") {
        console.error("[retrieveConversation] Failed:", err);
      }
    } finally {
      setLoadingConversation(false);
    }
  };

  const addConversation = async (user_id: string): Promise<Conversation | null> => {
    if (!user_id?.trim()) {
      return null;
    }

    if (creatingNewConversation) return null;

    const conversation_id = uuidv4();
    setCreatingNewConversation(true);
    const [graphData] = await Promise.all([getInitialGraph(user_id, conversation_id)]);

    if (graphData === null || collections === null || graphData.graph === null) {
      setCreatingNewConversation(false);
      return null;
    }

    const newConversation = draftConversation({
      id: conversation_id,
      graph: graphData.graph,
      presetId: graphData.preset_id,
      collectionNames: collections.map((collection) => collection.name),
      timestamp: new Date(),
    });
    setConversations([...(conversations || []), newConversation]);
    setCurrentConversation(conversation_id);
    setCreatingNewConversation(false);
    setConversationPreviews((prev) => ({
      ...prev,
      [conversation_id]: {
        title: newConversation.name,
        last_update_time: new Date().toISOString(),
      },
    }));
    if (currentPage === "chat") {
      changePage("chat", { conversation: conversation_id }, true);
    }
    return newConversation;
  };

  const removeConversation = (conversation_id: string) => {
    if (currentConversation === conversation_id) {
      setCurrentConversation(null);
    }
    setConversations([]);
    setConversationPreviews({});
    deleteConversation.mutate({ userId: id || "", conversationId: conversation_id });
    loadConversationsFromDB();
  };

  const selectConversation = (conversationId: string) => {
    if (conversationId === currentConversation) return;

    // Flag so the URL-sync effect doesn't overwrite this selection with stale searchParams
    programmaticSelectRef.current = true;

    // Direct state update — reliable regardless of URL/searchParams timing
    const alreadyLoaded = conversations.find((c) => c.id === conversationId);
    if (!alreadyLoaded) {
      const preview = conversationPreviews[conversationId];
      // retrieveConversation sets loadingConversation=true synchronously, so
      // the chat shows "Loading…" before the first render with empty queries
      retrieveConversation(
        conversationId,
        preview?.title ?? "Conversation",
        new Date(preview?.last_update_time ?? Date.now()),
      );
    }
    setCurrentConversation(conversationId);

    // Also update URL so refresh/back works (pushState → history entry added)
    changePage("chat", { conversation: conversationId }, false);
  };

  const setConversationStatus = (status: string, conversationId: string) => {
    setConversations((prevConversations) => withStatus(prevConversations, conversationId, status));
  };

  const setConversationTitle = async (title: string, conversationId: string) => {
    setConversations((prevConversations) => withName(prevConversations, conversationId, title));
    setConversationPreviews((prev) => ({
      ...prev,
      [conversationId]: {
        title: title,
        last_update_time: new Date().toISOString(),
      },
    }));
  };

  const setAllConversationStatuses = (status: string) => {
    setConversations((prevConversations) => withAllStatuses(prevConversations, status));
  };

  const addSuggestionToConversation = async (
    conversationId: string,
    queryId: string,
    user_id: string,
  ) => {
    // user_id may be empty (e.g. session not yet resolved) — the backend handles
    // empty user_id gracefully by generating generic suggestions without history.
    const auth_key = "";
    // Pass enabled collection names so the LLM can generate collection-aware suggestions
    const collectionNames = enabledCollections(conversations, conversationId).join(", ");

    const data: SuggestionPayload = await getSuggestions(
      user_id,
      conversationId,
      auth_key,
      collectionNames,
      prefs.language,
    );
    if (data.error) {
      console.error("[addSuggestionToConversation] Backend error:", data.error);
    }
    addMessageToConversation(
      [
        buildSuggestionMessage({
          conversationId,
          queryId,
          userId: user_id,
          suggestions: data.suggestions,
          error: data.error ?? "",
        }),
      ],
      conversationId,
      queryId,
    );
  };

  const addMessageToConversation = (
    messages: Message[],
    conversationId: string,
    queryId: string,
  ) => {
    setConversations((prevConversations) => {
      const { conversations: next, appended } = appendMessages(
        prevConversations,
        conversationId,
        queryId,
        messages,
      );
      // A frame can arrive for a turn a reload has not replayed yet. The store
      // declines to invent it; the warning is what makes that visible.
      if (!appended) {
        const conversation = prevConversations.find((c) => c.id === conversationId);
        console.warn(
          `Query ${queryId} not found in conversation ${conversationId} ${JSON.stringify(
            Object.keys(conversation?.queries ?? {}),
          )}`,
        );
      }
      return next;
    });
  };

  const getAllEnabledCollections = () => enabledCollections(conversations, currentConversation);

  const initializeEnabledCollections = (
    enabled: { [key: string]: boolean },
    collection_id: string,
  ) => {
    setConversations((prevConversations) =>
      withEnabledCollections(prevConversations, collection_id, enabled),
    );
  };

  const toggleCollectionEnabled = (collection_id: string, conversationId: string) => {
    setConversations((prevConversations) =>
      toggleCollection(prevConversations, conversationId, collection_id),
    );
  };

  const triggerAllCollections = (conversationId: string, enable: boolean) => {
    // Every collection that exists, not only the names this conversation happens
    // to remember: a collection imported after the conversation was built is
    // missing from its map, and "select all" used to leave it untouched.
    const knownNames = (collections ?? []).map((collection) => collection.name);
    setConversations((prevConversations) =>
      applyAllCollections(prevConversations, conversationId, knownNames, enable),
    );
  };

  // Flow-view state lives on each Query, never in its transcript. The backend
  // emits the available `graph` once per turn and one `edge` per hop; both are
  // routed here and stored on the query so the canvas can rebuild the traversal
  // (and a reloaded conversation replays the same picture from persistence).
  const setGraphForQuery = (conversationId: string, queryId: string, graph: GraphPayload) => {
    setConversations((prevConversations) =>
      withGraph(prevConversations, conversationId, queryId, graph),
    );
  };

  const addEdgeToQuery = (conversationId: string, queryId: string, edge: EdgePayload) => {
    setConversations((prevConversations) =>
      withEdge(prevConversations, conversationId, queryId, edge),
    );
  };

  const createNewQuery = (
    conversationId: string,
    prompt: string,
    query_id: string,
    prevConversations: Conversation[],
    messages: Message[] = [],
  ) =>
    buildQuery({
      conversationId,
      prompt,
      queryId: query_id,
      userId: id || "",
      conversations: prevConversations,
      messages,
    });

  const addQueryToConversation = (conversationId: string, query: string, query_id: string) => {
    setConversations((prevConversations) =>
      withQuery(
        prevConversations,
        conversationId,
        createNewQuery(conversationId, query, query_id, prevConversations),
      ),
    );
  };

  /**
   * Finalize a turn. The store also settles every message's `streamed` flag:
   * nothing inside a finished turn is still being written, and mapping over the
   * whole transcript clears a stale flag adopted from persistence.
   */
  const finishQuery = (conversationId: string, queryId: string) => {
    setConversations((prevConversations) =>
      withFinished(prevConversations, conversationId, queryId, new Date()),
    );
  };

  /**
   * Close the answer stream early, on the backend's `stream_end` marker.
   *
   * The answer text is complete at that point even though the turn is not:
   * title generation, the audit and persistence all still run, and the turn's
   * own `completed` message arrives later. Waiting for it kept the streaming
   * affordance alive over an answer that had already stopped growing — so the
   * marker clears `streamed` here and `finishQuery` stays as the safety net for
   * a turn that dies before it can send one.
   */
  const endAnswerStream = (conversationId: string, queryId: string) => {
    setConversations((prevConversations) =>
      withStreamEnded(prevConversations, conversationId, queryId, new Date()),
    );
  };

  const updateNERForQuery = (conversationId: string, queryId: string, NER: NERPayload) => {
    setConversations((prevConversations) =>
      withNER(prevConversations, conversationId, queryId, NER),
    );
  };

  const updateFeedbackForQuery = async (
    conversationId: string,
    queryId: string,
    feedback: number,
  ) => {
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation || conversation.error) return;

    // No stored vote and no vote are the same thing to the reducer.
    const currentVote = conversation.queries[queryId]?.feedback ?? null;
    if (feedbackAction(currentVote, feedback) === "retract") {
      await removeFeedback.mutateAsync({
        userId: id || "",
        conversationId,
        queryId,
      });
      setConversations((prevConversations) =>
        withFeedback(prevConversations, conversationId, queryId, null),
      );
    } else {
      handleAddFeedback(id || "", conversationId, queryId, feedback);
      setConversations((prevConversations) =>
        withFeedback(prevConversations, conversationId, queryId, feedback),
      );
    }
  };

  const handleAddFeedback = async (
    user_id: string,
    conversation_id: string,
    query_id: string,
    feedback: number,
  ) => {
    return addFeedback.mutateAsync({
      userId: user_id,
      conversationId: conversation_id,
      queryId: query_id,
      feedback,
    });
  };

  const handleAllConversationsError = () => {
    setConversations(withAllErrors);
  };

  const handleConversationError = (conversationId: string) => {
    setConversations((prevConversations) => withError(prevConversations, conversationId));
  };

  /**
   * Route one socket frame. The decoder decides what the frame means
   * (`conversation/websocket`); this is the only place that knows which setter
   * or API call an intent turns into.
   */
  const handleWebsocketMessage = (message: Message | null | undefined) => {
    const intent = websocketIntent(message);
    if (intent.kind === "ignore") return;
    if (process.env.NODE_ENV === "development") {
      console.log("Handling message type:", message?.type);
    }

    switch (intent.kind) {
      case "status":
        setConversationStatus(intent.text, intent.conversationId);
        return;
      case "title":
        setConversationTitle(intent.title, intent.conversationId);
        return;
      case "ner":
        updateNERForQuery(intent.conversationId, intent.queryId, intent.ner);
        return;
      case "completed":
        setConversationStatus("", intent.conversationId);
        finishQuery(intent.conversationId, intent.queryId);
        addSuggestionToConversation(intent.conversationId, intent.queryId, intent.userId);
        return;
      case "graph":
        // Stored on the query, then stop: graph/edge never enter the transcript.
        setGraphForQuery(intent.conversationId, intent.queryId, intent.graph);
        return;
      case "edge":
        addEdgeToQuery(intent.conversationId, intent.queryId, intent.edge);
        return;
      case "stream_end":
        // The marker carries no text, so it must not become a transcript entry —
        // it only closes the stream it terminates.
        endAnswerStream(intent.conversationId, intent.queryId);
        return;
      case "failure":
        handleConversationError(intent.conversationId);
        finishQuery(intent.conversationId, intent.queryId);
        setConversationStatus("", intent.conversationId);
        if (intent.rateLimited) enableRateLimitDialog();
        // Fall through: the failure is also shown as a card in the transcript.
        addMessageToConversation([intent.message], intent.conversationId, intent.queryId);
        return;
      case "append":
        addMessageToConversation([intent.message], intent.conversationId, intent.queryId);
        return;
    }
  };

  const startNewConversation = async () => {
    if (id) {
      const newConversation = await addConversation(id);
      if (newConversation) {
        setCurrentConversation(newConversation.id);
      }
    }
  };

  // ── Derived: last suggestion list for the current conversation ────────────
  const currentSuggestions = useMemo<string[]>(
    () => lastSuggestions(conversations, currentConversation),
    [conversations, currentConversation],
  );

  // ── Inline rename: update preview title locally, then persist to backend ──
  const renameConversation = async (conversationId: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed || !id) return;
    // Optimistic UI update
    setConversationPreviews((prev) => ({
      ...prev,
      [conversationId]: {
        ...(prev[conversationId] ?? { last_update_time: new Date().toISOString() }),
        title: trimmed,
      },
    }));
    // Persist to backend — pass empty rebuild array (title-only update)
    await saveConversation.mutateAsync({
      userId: id || "",
      conversationId,
      title: trimmed,
      rebuild: [],
    });
  };

  useEffect(() => {
    if (!collections) return;
    const names = collections.map((collection) => collection.name);
    setConversations((prevConversations) => withSeededCollections(prevConversations, names));
  }, [collections]);

  useEffect(() => {
    if (id && !initial_ref.current && initialized) {
      initial_ref.current = true;
      loadConversationsFromDB();
    }
    // loadConversationsFromDB is stable and guarded by initial_ref; run once when the user becomes ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, initialized]);

  useEffect(() => {
    // Skip the initial mount run — the [id, initialized] effect owns the first load.
    // This effect only reacts to genuine flag changes (e.g., after saveConfig).
    if (!convFlagMountedRef.current) {
      convFlagMountedRef.current = true;
      return;
    }
    if (id && initial_ref.current) {
      loadConversationsFromDB();
    }
    // React only to the fetch flag; id/loadConversationsFromDB are stable and read via refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchConversationFlag]);

  useEffect(() => {
    // "the workspace, on chat". This used to test pathname === "/", which was
    // the workspace's address when one route served the whole app; "/" is now
    // the marketing page, so the test had to move to the workspace path itself
    // rather than be dropped, or this effect would quietly stop ever firing.
    // The bare "/" stays as a partner because an old "/?page=chat" link is
    // served from the workspace through a rewrite, and this hook reports the
    // address in the bar, not the one the router matched.
    const onWorkspace = isAppPathname(pathname) || pathname === "/";

    // skip if a programmatic selectConversation() just ran — searchParams is stale
    if (programmaticSelectRef.current) {
      programmaticSelectRef.current = false;
      return;
    }

    const outcome = resolveSelection({
      pageParam: searchParams.get("page"),
      onWorkspace,
      initialised: initial_ref.current,
      hasSession: !!id,
      conversationParam: searchParams.get("conversation"),
      previews: conversationPreviews,
      currentId: currentConversation,
      loadedIds: conversations.map((conversation) => conversation.id),
    });

    if (outcome.kind === "redirect") {
      changePage("chat", { conversation: outcome.id }, true);
      return;
    }
    if (outcome.kind === "stay") return;

    if (outcome.load) {
      retrieveConversation(outcome.id, outcome.load.title, outcome.load.timestamp);
    }
    setCurrentConversation(outcome.id);
    // replaceState (used by changePage) does NOT trigger useSearchParams to
    // update, so the state update above is what keeps currentConversation from
    // staying null and sendQuery silently bailing.
    if (outcome.replaceUrl) changePage("chat", { conversation: outcome.id }, true);
    // changePage/conversations/retrieveConversation are stable; selection reacts only to URL/preview/id state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, pathname, conversationPreviews, id, currentConversation]);

  return (
    <ConversationContext.Provider
      value={{
        setConversations,
        setCurrentConversation,
        conversations,
        currentConversation,
        addConversation,
        removeConversation,
        selectConversation,
        setConversationStatus,
        setAllConversationStatuses,
        addMessageToConversation,
        initializeEnabledCollections,
        toggleCollectionEnabled,
        setGraphForQuery,
        addEdgeToQuery,
        startNewConversation,
        addQueryToConversation,
        creatingNewConversation,
        conversationPreviews,
        loadingConversations,
        setCreatingNewConversation,
        finishQuery,
        updateNERForQuery,
        updateFeedbackForQuery,
        triggerAllCollections,
        handleConversationError,
        handleAllConversationsError,
        addSuggestionToConversation,
        getAllEnabledCollections,
        loadConversationsFromDB,
        handleWebsocketMessage,
        loadingConversation,
        currentSuggestions,
        renameConversation,
      }}
    >
      {children}
    </ConversationContext.Provider>
  );
};
