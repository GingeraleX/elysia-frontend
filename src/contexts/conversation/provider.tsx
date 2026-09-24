"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Conversation } from "../../components/types";

import { NERPayload, SuggestionPayload, Message, type SocketFrame } from "@/domain/chat";
import {
  GraphInitPayload,
  SavedConversationPayload,
  ConversationPayload,
  SavedTreeData,
} from "@/domain/payloads";
import type { EdgePayload, GraphPayload, TurnTrace } from "@enviria/contracts";
import { v4 as uuidv4 } from "uuid";
import { CollectionContext } from "../collection-context";
import { SessionContext } from "../session-context";
import { ToastContext } from "../toast-context";
import { useQueryClient } from "@tanstack/react-query";
import { useAddFeedback, useRemoveFeedback } from "@/lib/queries/feedback";
import {
  conversationQuery,
  initializeGraphQuery,
  savedConversationsQuery,
  useDeleteConversation,
  useSaveConversation,
} from "@/lib/queries/conversations";
import { erpWritesKeys } from "@/lib/queries/erp-writes";
import { getSuggestions } from "@/lib/api/get-suggestions";
import { RouterContext } from "../router-context";
import { useLocalization } from "../localization-context";
import { usePathname, useSearchParams } from "next/navigation";
import { isAppPathname } from "@/lib/i18n/paths";
import { type RebuildEntry } from "@/domain/chat";
import { ConversationContext, type ConversationContextValue } from "./context";
import {
  appendMessages,
  applyAllCollections,
  buildQuery,
  buildSuggestionMessage,
  draftConversation,
  feedbackAction,
  enabledCollections,
  hasQuery,
  lastSuggestions,
  toggleCollection,
  withAllErrors,
  withAllStatuses,
  withConversation,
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
import { collectTrees, mergePreviews, readableTrees } from "./trees";
import { claimsAddress, outcomeKey, resolveSelection } from "./selection";
import { dispatchFrame } from "./frame-dispatch";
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
 *
 * The actions are `useCallback`s, and the value they are handed out in is
 * memoised: a provider render that changes nothing — a parent re-rendering, a
 * session flag the chat does not care about — must not re-render every
 * consumer of the context. That is why the actions are declared in dependency
 * order (each one names the ones it calls) rather than in the order they were
 * first written.
 */

export const ConversationProvider = ({ children }: { children: React.ReactNode }) => {
  const { collections } = useContext(CollectionContext);
  // Conversation data goes through the shared query cache, so deleting or
  // renaming a conversation invalidates the same key a reader would prefetch.
  const queryClient = useQueryClient();
  // The mutation functions are stable; the mutation objects they come with are
  // not, and an action that depends on one of those objects would change
  // identity on every render.
  const { mutateAsync: saveConversationMutate } = useSaveConversation();
  const { mutate: deleteConversationMutate, mutateAsync: deleteConversationAsync } =
    useDeleteConversation();
  const { mutateAsync: addFeedbackMutate } = useAddFeedback();
  const { mutateAsync: removeFeedbackMutate } = useRemoveFeedback();
  const { id, enableRateLimitDialog, enableUpgradeDialog, initialized, fetchConversationFlag } =
    useContext(SessionContext);

  const { changePage } = useContext(RouterContext);
  const { showErrorToast } = useContext(ToastContext);
  // Suggestions follow the UI language — sent to /util/follow_up_suggestions
  const { prefs, t } = useLocalization();

  const searchParams = useSearchParams();
  const pathname = usePathname();

  // The identity whose history has been read. A boolean latch was not enough:
  // signing in swaps the guest fingerprint for the account id without a reload,
  // and a latch that had already fired left the account looking at the guest's
  // empty sidebar for the rest of the session.
  const loadedForRef = useRef<string | null>(null);
  // The identity whose page is in flight, or null when none is. A boolean mutex
  // dropped the account's first read whenever the guest's was still arriving:
  // signing in mid-flight left the latch set, the lock held, and the guest's
  // answer landing in the account's sidebar when it finally came back.
  const loadingForRef = useRef<string | null>(null);
  // The rows the server has returned so far, across every page. Kept apart from
  // the previews because the previews also hold unsaved drafts, and the
  // duplicate cleanup below deletes rows — a draft must never be its input.
  const savedTreesRef = useRef<{ [key: string]: SavedTreeData }>({});
  // The conversations whose transcript is being loaded right now. The address
  // bar asks for one and so does the sidebar: two loads would append the same
  // conversation twice and replay its frames twice.
  const loadingConversationIdsRef = useRef<Set<string>>(new Set());
  // The outcome the URL-sync effect last acted on. The effect runs again on
  // every re-render the URL, the previews or the conversation list change, and
  // it has to be able to tell a new decision from the same decision again.
  const lastOutcomeRef = useRef<string | null>(null);
  // Skip the [fetchConversationFlag] effect on initial mount
  // (initial load is handled exclusively by the [id, initialized] effect)
  const convFlagMountedRef = useRef<boolean>(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationPreviews, setConversationPreviews] = useState<{
    [key: string]: SavedTreeData;
  }>({});
  const [currentConversation, setCurrentConversation] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMoreConversations, setLoadingMoreConversations] = useState(false);
  // How much history the server says there is, and how much of it has been
  // read. The difference is what the sidebar offers to load.
  const [conversationTotal, setConversationTotal] = useState(0);
  const [conversationOffset, setConversationOffset] = useState(0);
  const [creatingNewConversation, setCreatingNewConversation] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);

  const getInitialGraph = useCallback(
    async (user_id: string, conversation_id: string) => {
      if (user_id === "") return null;
      // Send the UI language so the graph's node names localize like the socket
      // statuses do; the backend falls back to the browser default.
      const data: GraphInitPayload = await queryClient.fetchQuery(
        initializeGraphQuery(user_id, conversation_id, prefs.language),
      );
      return data;
    },
    [prefs.language, queryClient],
  );

  const addConversation = useCallback(
    async (user_id: string): Promise<Conversation | null> => {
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
      // The functional form: the list this appends to may have changed while
      // the graph was being fetched.
      setConversations((prev) => [...prev, newConversation]);
      setCurrentConversation(conversation_id);
      setCreatingNewConversation(false);
      setConversationPreviews((prev) => ({
        ...prev,
        [conversation_id]: {
          title: newConversation.name,
          last_update_time: new Date().toISOString(),
        },
      }));
      // The page is read from the address rather than from the render that
      // started this. The draft is created while the reader may already have
      // opened another view — the empty draft is made as the history is read,
      // and the router resolves the page in the same tick — so a captured
      // "chat" re-pointed the address at the chat view and threw the reader
      // out of the page they opened.
      const livePage = new URLSearchParams(window.location.search).get("page");
      if (claimsAddress(livePage)) {
        changePage("chat", { conversation: conversation_id }, true);
      }
      return newConversation;
    },
    [changePage, collections, creatingNewConversation, getInitialGraph],
  );

  const startNewConversation = useCallback(async () => {
    if (id) {
      const newConversation = await addConversation(id);
      if (newConversation) {
        setCurrentConversation(newConversation.id);
      }
    }
  }, [addConversation, id]);

  /**
   * Read one page of the history into the sidebar.
   *
   * Offset zero starts the list again; any other offset appends to it. The
   * pages accumulate in `savedTreesRef` so the duplicate cleanup sees the whole
   * history that has been read rather than one page of it — a page holding a
   * single untitled row would otherwise look like a duplicate of nothing and be
   * kept while its twin on the previous page was deleted.
   */
  const loadConversationsFromDB = useCallback(
    async (offset = 0) => {
      if (!id) return;
      // One page per identity at a time. A read belonging to the identity that
      // has just been replaced does not hold this against the new one: it is
      // left to finish, and its answer is discarded below.
      if (loadingForRef.current === id) return;
      loadingForRef.current = id;

      // What the server had told us before this read. A preview that is not in
      // here was made in this tab and never saved, so it is the one thing a
      // first page is not allowed to drop.
      const previouslyRead = savedTreesRef.current;
      const replacing = offset === 0;
      if (replacing) {
        savedTreesRef.current = {};
        setLoadingConversations(true);
      } else {
        setLoadingMoreConversations(true);
      }
      try {
        const data: SavedConversationPayload = await queryClient.fetchQuery(
          savedConversationsQuery(id, offset),
        );

        // The reader may have changed while the page was on its way. These
        // rows, this total and this offset belong to the one who asked for
        // them, and writing them now would hand the account the guest's list.
        if (loadedForRef.current !== id) return;

        const read = readableTrees(data);
        savedTreesRef.current = { ...savedTreesRef.current, ...read };
        const { trees, hasConversations, stale } = collectTrees({
          ...data,
          trees: savedTreesRef.current,
        });
        savedTreesRef.current = trees;

        // Older duplicates accumulate when the app loaded while Weaviate was
        // empty and auto-created a conversation each time. Keep the newest,
        // delete the rest — but never the one the reader has open, which is a
        // conversation they are using rather than a leftover.
        const doomed = stale.filter((conversationId) => conversationId !== currentConversation);
        for (const conversationId of doomed) {
          deleteConversationMutate({ userId: id, conversationId });
        }

        setConversationPreviews((prev) =>
          mergePreviews(prev, { trees, previouslyRead, replacing, doomed }),
        );
        setConversationTotal(data.total);
        // The server's offset counts the rows it sent, not the ones this client
        // can render: advancing by the readable count would re-read a page.
        setConversationOffset(offset + Object.keys(data.trees).length);

        // Only auto-create when the first page found nothing at all. A later
        // page coming back empty is the end of the list, not a new reader.
        if (replacing && !hasConversations) {
          await startNewConversation();
        }
      } finally {
        // Only the read that still owns the lock releases it, and only that
        // read turns the spinner off: a discarded answer must not clear the
        // flags of the read that replaced it, nor leave the lock held for ever
        // — either would leave the list empty for the rest of the session.
        if (loadingForRef.current === id) {
          loadingForRef.current = null;
          setLoadingConversations(false);
          setLoadingMoreConversations(false);
        }
      }
    },
    [currentConversation, deleteConversationMutate, id, queryClient, startNewConversation],
  );

  /** Read the next page of the history, if the server says there is one. */
  const loadMoreConversations = useCallback(() => {
    if (conversationOffset >= conversationTotal) return;
    void loadConversationsFromDB(conversationOffset);
  }, [conversationOffset, conversationTotal, loadConversationsFromDB]);

  const setConversationStatus = useCallback((status: string, conversationId: string) => {
    setConversations((prevConversations) => withStatus(prevConversations, conversationId, status));
  }, []);

  const setConversationTitle = useCallback(async (title: string, conversationId: string) => {
    setConversations((prevConversations) => withName(prevConversations, conversationId, title));
    setConversationPreviews((prev) => ({
      ...prev,
      [conversationId]: {
        title: title,
        last_update_time: new Date().toISOString(),
      },
    }));
  }, []);

  const setAllConversationStatuses = useCallback((status: string) => {
    setConversations((prevConversations) => withAllStatuses(prevConversations, status));
  }, []);

  const addMessageToConversation = useCallback(
    (messages: Message[], conversationId: string, queryId: string) => {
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
    },
    [],
  );

  const addSuggestionToConversation = useCallback(
    async (conversationId: string, queryId: string, user_id: string) => {
      // A frame can outlive the transcript it belongs to: after a reload the turn
      // may not have been replayed yet. Generating suggestions for it spent a
      // model call and surfaced its failure as an error for a card with nowhere
      // to render. The list read here is the live one: the socket routes frames
      // through the latest handler, so this closure sees the current turn.
      if (!hasQuery(conversations, conversationId, queryId)) {
        console.warn(`[addSuggestionToConversation] unknown turn ${queryId} in ${conversationId}`);
        return;
      }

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
        // Auxiliary generation: the turn already shows its failure card, so this
        // stays a diagnostic rather than an error the reader has to see twice.
        console.warn("[addSuggestionToConversation] Backend error:", data.error);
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
    },
    [addMessageToConversation, conversations, prefs.language],
  );

  const finishQuery = useCallback(
    (conversationId: string, queryId: string, trace: TurnTrace | null) => {
      setConversations((prevConversations) =>
        withFinished(prevConversations, conversationId, queryId, new Date(), trace),
      );
    },
    [],
  );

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
  const endAnswerStream = useCallback((conversationId: string, queryId: string) => {
    setConversations((prevConversations) =>
      withStreamEnded(prevConversations, conversationId, queryId, new Date()),
    );
  }, []);

  const updateNERForQuery = useCallback(
    (conversationId: string, queryId: string, NER: NERPayload) => {
      setConversations((prevConversations) =>
        withNER(prevConversations, conversationId, queryId, NER),
      );
    },
    [],
  );

  const handleAddFeedback = useCallback(
    async (user_id: string, conversation_id: string, query_id: string, feedback: number) => {
      return addFeedbackMutate({
        userId: user_id,
        conversationId: conversation_id,
        queryId: query_id,
        feedback: feedback,
      });
    },
    [addFeedbackMutate],
  );

  const updateFeedbackForQuery = useCallback(
    async (conversationId: string, queryId: string, feedback: number) => {
      const conversation = conversations.find((c) => c.id === conversationId);
      if (!conversation || conversation.error) return;

      // No stored vote and no vote are the same thing to the reducer.
      const currentVote = conversation.queries[queryId]?.feedback ?? null;
      if (feedbackAction(currentVote, feedback) === "retract") {
        await removeFeedbackMutate({
          userId: id || "",
          conversationId,
          queryId,
        });
        setConversations((prevConversations) =>
          withFeedback(prevConversations, conversationId, queryId, null),
        );
      } else {
        void handleAddFeedback(id || "", conversationId, queryId, feedback);
        setConversations((prevConversations) =>
          withFeedback(prevConversations, conversationId, queryId, feedback),
        );
      }
    },
    [conversations, handleAddFeedback, id, removeFeedbackMutate],
  );

  const handleAllConversationsError = useCallback(() => {
    setConversations(withAllErrors);
  }, []);

  const handleConversationError = useCallback((conversationId: string) => {
    setConversations((prevConversations) => withError(prevConversations, conversationId));
  }, []);

  // Flow-view state lives on each Query, never in its transcript. The backend
  // emits the available `graph` once per turn and one `edge` per hop; both are
  // routed here and stored on the query so the canvas can rebuild the traversal
  // (and a reloaded conversation replays the same picture from persistence).
  const setGraphForQuery = useCallback(
    (conversationId: string, queryId: string, graph: GraphPayload) => {
      setConversations((prevConversations) =>
        withGraph(prevConversations, conversationId, queryId, graph),
      );
    },
    [],
  );

  const addEdgeToQuery = useCallback(
    (conversationId: string, queryId: string, edge: EdgePayload) => {
      setConversations((prevConversations) =>
        withEdge(prevConversations, conversationId, queryId, edge),
      );
    },
    [],
  );

  /**
   * Route one socket frame. The decoder decides what the frame means
   * (`conversation/websocket`); `dispatchFrame` decides which setter or API call
   * that turns into, including the order a failure has to run in.
   */
  const handleWebsocketMessage = useCallback(
    (message: SocketFrame | null | undefined) => {
      dispatchFrame(message, {
        setStatus: setConversationStatus,
        setTitle: (title, conversationId) => {
          void setConversationTitle(title, conversationId);
        },
        updateNER: updateNERForQuery,
        finish: finishQuery,
        refreshErpWrites: (conversationId) => {
          void queryClient.invalidateQueries({
            queryKey: erpWritesKeys.forConversation(conversationId),
          });
        },
        addSuggestion: (conversationId, queryId, userId) => {
          void addSuggestionToConversation(conversationId, queryId, userId);
        },
        setGraph: setGraphForQuery,
        addEdge: addEdgeToQuery,
        endStream: endAnswerStream,
        markError: handleConversationError,
        append: (message, conversationId, queryId) =>
          addMessageToConversation([message], conversationId, queryId),
        rateLimited: enableRateLimitDialog,
        quotaExhausted: enableUpgradeDialog,
      });
    },
    [
      addEdgeToQuery,
      addMessageToConversation,
      addSuggestionToConversation,
      enableRateLimitDialog,
      enableUpgradeDialog,
      endAnswerStream,
      finishQuery,
      handleConversationError,
      queryClient,
      setConversationStatus,
      setConversationTitle,
      setGraphForQuery,
      updateNERForQuery,
    ],
  );

  const retrieveConversation = useCallback(
    async (conversationId: string, conversationName: string, timestamp: Date) => {
      // The transcript of a conversation is loaded once. A second load would
      // append the conversation a second time and replay its frames again.
      if (loadingConversationIdsRef.current.has(conversationId)) return;
      loadingConversationIdsRef.current.add(conversationId);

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
            const rawRebuild: RebuildEntry[] = data.rebuild;
            const transcript = normaliseRebuild(rawRebuild, conversationId, userId);
            const flows = flowByQuery(rawRebuild);
            const last = lastFlow(flows);

            const newConversation = replayedConversation({
              id: conversationId,
              name: conversationName,
              timestamp,
              collectionNames: (collections ?? []).map((collection) => collection.name),
              // The ratings the reader cast on these turns, so the reloaded
              // chat shows them again.
              queries: rebuildQueries(transcript, flows, conversationId, userId, data.feedback),
              canonicalGraph: graphData?.graph ?? null,
              canonicalPresetId: graphData?.preset_id,
              fallback: last,
            });

            setConversations((prevConversations) =>
              withConversation(prevConversations, newConversation),
            );

            // 'completed' → finishQuery only (no suggestion API calls for history).
            // 'status'    → skipped, so a finished conversation never says "Processing…".
            for (const step of replaySteps(transcript)) {
              try {
                if (step.kind === "finish") {
                  // No trace: a replayed turn's trace was attached when the
                  // transcript was rebuilt, and null keeps it.
                  finishQuery(step.conversationId, step.queryId, null);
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
        loadingConversationIdsRef.current.delete(conversationId);
        setLoadingConversation(false);
      }
    },
    [
      collections,
      conversations,
      finishQuery,
      getInitialGraph,
      handleWebsocketMessage,
      id,
      queryClient,
    ],
  );

  /**
   * Delete a conversation, then read the list back.
   *
   * The row goes immediately — a delete that waits for the round trip feels
   * broken — but the reload only starts once the server has answered. It used
   * to fire both at once, and the list query was still fresh from the load a
   * moment earlier, so the cache answered with the conversation that had just
   * been deleted and the row came straight back.
   *
   * A refused delete is said out loud. It used to fail in silence, which is
   * indistinguishable from a delete that worked and then undid itself.
   */
  const removeConversation = useCallback(
    async (conversation_id: string) => {
      if (!id) return;
      if (currentConversation === conversation_id) {
        setCurrentConversation(null);
      }
      setConversations((prev) =>
        prev.filter((conversation) => conversation.id !== conversation_id),
      );
      setConversationPreviews((prev) => {
        const next = { ...prev };
        delete next[conversation_id];
        return next;
      });
      delete savedTreesRef.current[conversation_id];

      try {
        await deleteConversationAsync({ userId: id, conversationId: conversation_id });
      } catch (error) {
        showErrorToast(
          t("chat.deleteConversationFailed"),
          error instanceof Error ? error.message : undefined,
        );
      }
      // Either way the server is the authority: a refused delete puts the row
      // back, a successful one leaves the list without it.
      await loadConversationsFromDB(0);
    },
    [currentConversation, deleteConversationAsync, id, loadConversationsFromDB, showErrorToast, t],
  );

  const selectConversation = useCallback(
    (conversationId: string) => {
      if (conversationId === currentConversation) return;

      // Direct state update — reliable regardless of URL/searchParams timing
      const alreadyLoaded = conversations.find((c) => c.id === conversationId);
      if (!alreadyLoaded) {
        const preview = conversationPreviews[conversationId];
        // retrieveConversation sets loadingConversation=true synchronously, so
        // the chat shows "Loading…" before the first render with empty queries
        void retrieveConversation(
          conversationId,
          preview?.title ?? "Conversation",
          new Date(preview?.last_update_time ?? Date.now()),
        );
      }
      setCurrentConversation(conversationId);

      // Also update URL so refresh/back works (pushState → history entry added)
      changePage("chat", { conversation: conversationId }, false);
    },
    [changePage, conversationPreviews, conversations, currentConversation, retrieveConversation],
  );

  const createNewQuery = useCallback(
    (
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
      }),
    [id],
  );

  const addQueryToConversation = useCallback(
    (conversationId: string, query: string, query_id: string) => {
      setConversations((prevConversations) =>
        withQuery(
          prevConversations,
          conversationId,
          createNewQuery(conversationId, query, query_id, prevConversations),
        ),
      );
    },
    [createNewQuery],
  );

  const getAllEnabledCollections = useCallback(
    () => enabledCollections(conversations, currentConversation),
    [conversations, currentConversation],
  );

  const initializeEnabledCollections = useCallback(
    (enabled: { [key: string]: boolean }, collection_id: string) => {
      setConversations((prevConversations) =>
        withEnabledCollections(prevConversations, collection_id, enabled),
      );
    },
    [],
  );

  const toggleCollectionEnabled = useCallback((collection_id: string, conversationId: string) => {
    setConversations((prevConversations) =>
      toggleCollection(prevConversations, conversationId, collection_id),
    );
  }, []);

  const triggerAllCollections = useCallback(
    (conversationId: string, enable: boolean) => {
      // Every collection that exists, not only the names this conversation happens
      // to remember: a collection imported after the conversation was built is
      // missing from its map, and "select all" used to leave it untouched.
      const knownNames = (collections ?? []).map((collection) => collection.name);
      setConversations((prevConversations) =>
        applyAllCollections(prevConversations, conversationId, knownNames, enable),
      );
    },
    [collections],
  );

  // ── Derived: last suggestion list for the current conversation ────────────
  const currentSuggestions = useMemo<string[]>(
    () => lastSuggestions(conversations, currentConversation),
    [conversations, currentConversation],
  );

  // ── Inline rename: update preview title locally, then persist to backend ──
  /**
   * Rename a conversation, optimistically, and say so if the server refuses.
   *
   * The timestamp moves with the title because the server moves it too: the
   * list is ordered by last touch, so a rename that kept the old stamp would
   * leave the row where it was here and put it at the top after a reload.
   */
  const renameConversation = useCallback(
    async (conversationId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed || !id) return;
      const previous = conversationPreviews[conversationId];
      const renamed = { title: trimmed, last_update_time: new Date().toISOString() };
      setConversationPreviews((prev) => ({ ...prev, [conversationId]: renamed }));
      setConversations((prev) => withName(prev, conversationId, trimmed));
      if (savedTreesRef.current[conversationId]) savedTreesRef.current[conversationId] = renamed;

      try {
        // An empty rebuild is a title-only save: the backend keeps the
        // transcript it already holds rather than writing an empty one.
        await saveConversationMutate({
          userId: id,
          conversationId,
          title: trimmed,
          rebuild: [],
        });
      } catch (error) {
        setConversationPreviews((prev) => {
          const next = { ...prev };
          if (previous) next[conversationId] = previous;
          else delete next[conversationId];
          return next;
        });
        if (previous) savedTreesRef.current[conversationId] = previous;
        setConversations((prev) => withName(prev, conversationId, previous?.title ?? trimmed));
        showErrorToast(
          t("chat.renameConversationFailed"),
          error instanceof Error ? error.message : undefined,
        );
      }
    },
    [conversationPreviews, id, saveConversationMutate, showErrorToast, t],
  );

  useEffect(() => {
    if (!collections) return;
    const names = collections.map((collection) => collection.name);
    setConversations((prevConversations) => withSeededCollections(prevConversations, names));
  }, [collections]);

  useEffect(() => {
    if (!id || !initialized || loadedForRef.current === id) return;
    // Signing in swaps the fingerprint for the account id in the same tab. The
    // guest's history — and the empty draft auto-created for it — belongs to
    // the identity that asked for it, so it is cleared rather than carried
    // into the account's sidebar.
    if (loadedForRef.current !== null) {
      setConversations([]);
      setConversationPreviews({});
      setCurrentConversation(null);
      setConversationTotal(0);
      setConversationOffset(0);
      lastOutcomeRef.current = null;
    }
    loadedForRef.current = id;
    void loadConversationsFromDB(0);
    // The latch is keyed to the identity, so this runs once per identity rather
    // than once per session.
  }, [id, initialized, loadConversationsFromDB]);

  useEffect(() => {
    // Skip the initial mount run — the [id, initialized] effect owns the first load.
    // This effect only reacts to genuine flag changes (e.g., after saveConfig).
    if (!convFlagMountedRef.current) {
      convFlagMountedRef.current = true;
      return;
    }
    if (id && loadedForRef.current === id) {
      void loadConversationsFromDB(0);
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

    // The address bar is read live, not through the searchParams hook:
    // changePage writes it with the native history API, and the hook can lag a
    // render behind that write. This effect re-runs on every streamed frame,
    // and a lagging copy let one of those frames revert a fresh sidebar
    // selection back to the conversation still typing.
    const address = new URLSearchParams(window.location.search);

    const outcome = resolveSelection({
      pageParam: address.get("page"),
      onWorkspace,
      initialised: loadedForRef.current === id,
      hasSession: !!id,
      conversationParam: address.get("conversation"),
      previews: conversationPreviews,
      currentId: currentConversation,
      loadedIds: conversations.map((conversation) => conversation.id),
    });

    // The same decision, taken again, is not a new decision: acting on it would
    // start the load this effect has just started.
    const key = outcomeKey(outcome);
    if (key === lastOutcomeRef.current) return;
    lastOutcomeRef.current = key;

    if (outcome.kind === "redirect") {
      changePage("chat", { conversation: outcome.id }, true);
      return;
    }
    if (outcome.kind === "stay") return;

    if (outcome.load) {
      void retrieveConversation(outcome.id, outcome.load.title, outcome.load.timestamp);
    }
    setCurrentConversation(outcome.id);
    // replaceState (used by changePage) does NOT trigger useSearchParams to
    // update, so the state update above is what keeps currentConversation from
    // staying null and sendQuery silently bailing.
    if (outcome.replaceUrl) changePage("chat", { conversation: outcome.id }, true);
    // searchParams stays a dependency as the re-run trigger for back/forward
    // navigations; the decision itself reads the live address bar above.
  }, [
    changePage,
    conversations,
    conversationPreviews,
    currentConversation,
    id,
    pathname,
    retrieveConversation,
    searchParams,
  ]);

  const value = useMemo<ConversationContextValue>(
    () => ({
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
      loadMoreConversations,
      remainingConversations: Math.max(0, conversationTotal - conversationOffset),
      loadingMoreConversations,
      handleWebsocketMessage,
      loadingConversation,
      currentSuggestions,
      renameConversation,
    }),
    [
      addConversation,
      addEdgeToQuery,
      addMessageToConversation,
      addQueryToConversation,
      addSuggestionToConversation,
      conversations,
      conversationPreviews,
      conversationOffset,
      conversationTotal,
      currentConversation,
      currentSuggestions,
      creatingNewConversation,
      finishQuery,
      getAllEnabledCollections,
      handleAllConversationsError,
      handleConversationError,
      handleWebsocketMessage,
      initializeEnabledCollections,
      loadMoreConversations,
      loadingConversation,
      loadingConversations,
      loadingMoreConversations,
      removeConversation,
      renameConversation,
      selectConversation,
      setAllConversationStatuses,
      setConversationStatus,
      setGraphForQuery,
      startNewConversation,
      toggleCollectionEnabled,
      triggerAllCollections,
      updateFeedbackForQuery,
      updateNERForQuery,
    ],
  );

  return <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>;
};
