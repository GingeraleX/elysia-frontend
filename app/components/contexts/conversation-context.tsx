"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Conversation, initialConversation } from "../types";

import {
  Query,
  NERPayload,
  TitlePayload,
  SuggestionPayload,
  Message,
  TextPayload,
  UserPromptPayload,
  ResponsePayload,
} from "@/app/types/chat";
import {
  GraphInitPayload,
  SavedConversationPayload,
  ConversationPayload,
  SavedTreeData,
  BasePayload,
} from "@/app/types/payloads";
import { GraphPayload, EdgePayload } from "@/app/types/objects";
import { v4 as uuidv4 } from "uuid";
import { CollectionContext } from "./collection-context";

import { SessionContext } from "./session-context";

import { useQueryClient } from "@tanstack/react-query";
import {
  conversationKeys,
  conversationQuery,
  savedConversationsQuery,
} from "@/lib/queries/conversations";
import { initializeGraph } from "@/app/api/initialize-graph";
import { getSuggestions } from "@/app/api/get-suggestions";
import { deleteConversation } from "@/app/api/delete-conversation";
import { saveConversation } from "@/app/api/save-conversation";
import { addFeedback } from "@/app/api/add-feedback";
import { deleteFeedback } from "@/app/api/delete-feedback";
import { RouterContext } from "./router-context";
import { useLocalization } from "./localization-context";
import { usePathname, useSearchParams } from "next/navigation";
import { isAppPathname } from "@/app/i18n/paths";
import { type RebuildEntry } from "@/app/utils/flow-graph";

export const ConversationContext = createContext<{
  conversations: Conversation[];
  setConversations: (conversations: Conversation[]) => void;
  currentConversation: string | null;
  setCurrentConversation: (currentConversation: string | null) => void;
  creatingNewConversation: boolean;
  setCreatingNewConversation: (creatingNewConversation: boolean) => void;
  loadingConversations: boolean;
  addConversation: (user_id: string) => Promise<Conversation | null>;
  removeConversation: (conversation_id: string) => void;
  selectConversation: (id: string) => void;
  setConversationStatus: (status: string, conversationId: string) => void;
  handleConversationError: (conversationId: string) => void;
  addMessageToConversation: (
    messages: Message[],
    conversationId: string,
    queryId: string
  ) => void;
  initializeEnabledCollections: (
    collections: { [key: string]: boolean },
    collection_id: string
  ) => void;
  toggleCollectionEnabled: (
    collection_id: string,
    conversationId: string
  ) => void;
  setGraphForQuery: (
    conversationId: string,
    queryId: string,
    graph: GraphPayload
  ) => void;
  addEdgeToQuery: (
    conversationId: string,
    queryId: string,
    edge: EdgePayload
  ) => void;
  addQueryToConversation: (
    conversationId: string,
    query: string,
    query_id: string
  ) => void;
  finishQuery: (conversationId: string, queryId: string) => void;
  updateNERForQuery: (
    conversationId: string,
    queryId: string,
    NER: NERPayload
  ) => void;
  updateFeedbackForQuery: (
    conversationId: string,
    queryId: string,
    feedback: number
  ) => void;
  setAllConversationStatuses: (status: string) => void;
  startNewConversation: () => void;
  getAllEnabledCollections: () => string[];
  triggerAllCollections: (conversationId: string, enable: boolean) => void;
  handleAllConversationsError: () => void;
  conversationPreviews: { [key: string]: SavedTreeData };
  addSuggestionToConversation: (
    conversationId: string,
    queryId: string,
    user_id: string
  ) => void;
  loadConversationsFromDB: () => void;
  handleWebsocketMessage: (message: Message) => void;
  loadingConversation: boolean;
  /** Suggestions for the active conversation's last completed query. */
  currentSuggestions: string[];
  /** Rename a conversation — updates both local state and persists to backend. */
  renameConversation: (conversationId: string, newTitle: string) => Promise<void>;
}>({
  conversations: [],
  setConversations: () => {},
  currentConversation: null,
  setCurrentConversation: () => {},
  creatingNewConversation: false,
  setCreatingNewConversation: () => {},
  loadingConversations: false,
  loadingConversation: false,
  startNewConversation: () => {},
  conversationPreviews: {},
  addConversation: () => Promise.resolve(null),
  removeConversation: () => {},
  selectConversation: () => {},
  setConversationStatus: () => {},
  setAllConversationStatuses: () => {},
  addMessageToConversation: () => {},
  initializeEnabledCollections: () => {},
  handleConversationError: () => {},
  toggleCollectionEnabled: () => {},
  handleWebsocketMessage: () => {},
  setGraphForQuery: () => {},
  addEdgeToQuery: () => {},
  addQueryToConversation: () => {},
  finishQuery: () => {},
  updateNERForQuery: () => {},
  updateFeedbackForQuery: () => {},
  triggerAllCollections: () => {},
  handleAllConversationsError: () => {},
  addSuggestionToConversation: () => {},
  getAllEnabledCollections: () => [],
  loadConversationsFromDB: () => {},
  currentSuggestions: [],
  renameConversation: () => Promise.resolve(),
});

export const ConversationProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { collections } = useContext(CollectionContext);
  // Conversation data goes through the shared query cache, so deleting or
  // renaming a conversation invalidates the same key a reader would prefetch.
  const queryClient = useQueryClient();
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
  const [currentConversation, setCurrentConversation] = useState<string | null>(
    null
  );
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [creatingNewConversation, setCreatingNewConversation] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);

  const getInitialGraph = async (user_id: string, conversation_id: string) => {
    if (user_id === "") return null;
    // Send the UI language so the graph's node names localize like the socket
    // statuses do; the backend falls back to the browser default.
    const data: GraphInitPayload = await initializeGraph(
      user_id,
      conversation_id,
      false,
      prefs.language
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
      savedConversationsQuery(id || "")
    );

    let hasConversations = false;
    const trees: Record<string, { title: string; last_update_time: string }> = {};

    // Safely check if data and data.trees exist before iterating
    if (data && data.trees && typeof data.trees === 'object') {
      for (const [key, value] of Object.entries(data.trees)) {
        if (value && value.title && value.last_update_time) {
          trees[key] = value;
          hasConversations = true;
        }
      }
    }

    // Deduplicate empty "New Conversation" entries — keep only the most recent one.
    // Multiple entries accumulate when the app loaded while Weaviate was empty and
    // auto-created a new conversation each time. Delete the older duplicates.
    const newConvEntries = Object.entries(trees)
      .filter(([, v]) => v.title === "New Conversation")
      .sort(([, a], [, b]) => new Date(b.last_update_time).getTime() - new Date(a.last_update_time).getTime());

    if (newConvEntries.length > 1) {
      // Keep the most recent, delete the rest
      const toDelete = newConvEntries.slice(1);
      for (const [key] of toDelete) {
        delete trees[key];
        deleteConversation(id || "", key); // fire-and-forget
      }
    }

    // Push deduplicated previews into state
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
    timestamp: Date
  ) => {
    setLoadingConversation(true);
    try {
      const conversation = conversations.find((c) => c.id === conversationId);
      if (conversation) {
        setCurrentConversation(conversationId);
      } else {
        const data: ConversationPayload = await queryClient.fetchQuery(
          conversationQuery(id || "", conversationId)
        );
        setCreatingNewConversation(true);
        try {
          const graphData = await getInitialGraph(id || "", conversationId);
          const initialGraph = graphData?.graph ?? null;

          // ── Normalise rebuild data ──────────────────────────────────────
          // The backend persists history as compact {role,content,query_id} objects.
          // Convert to equivalent Message objects so downstream logic is uniform.
          const rawRebuild: RebuildEntry[] = data.rebuild ?? [];
          let normalizedRebuild: Message[];

          const isRoleFormat =
            rawRebuild.length > 0 && rawRebuild[0]?.role != null;

          if (isRoleFormat) {
            normalizedRebuild = [];
            for (const entry of rawRebuild) {
              const qid: string = entry.query_id ?? uuidv4();
              if (entry.role === "user") {
                normalizedRebuild.push({
                  type: "user_prompt",
                  id: uuidv4(),
                  conversation_id: conversationId,
                  query_id: qid,
                  user_id: id || "",
                  payload: { prompt: entry.content ?? "" } as UserPromptPayload,
                } as Message);
              } else if (entry.role === "assistant") {
                normalizedRebuild.push({
                  type: "text",
                  id: uuidv4(),
                  conversation_id: conversationId,
                  query_id: qid,
                  user_id: id || "",
                  payload: {
                    type: "response",
                    metadata: {},
                    objects: [{ text: entry.content ?? "" }],
                  } as ResponsePayload,
                } as Message);
                // Mark as finished so FeedbackButtons render correctly
                normalizedRebuild.push({
                  type: "completed",
                  id: uuidv4(),
                  conversation_id: conversationId,
                  query_id: qid,
                  user_id: id || "",
                  payload: { error: "" },
                } as Message);
              }
            }
          } else {
            normalizedRebuild = rawRebuild as Message[];
          }

          // Extract user turns to build the query map
          const queries = normalizedRebuild.filter(
            (m): m is Message =>
              m != null &&
              m.type === "user_prompt" &&
              m.payload != null &&
              typeof (m.payload as UserPromptPayload).prompt === "string"
          );

          // Build queries unconditionally — the flow view is needed for
          // FlowDisplay only, NOT for basic chat history. Assign sequential
          // index for stable sort.
          //
          // Each assistant turn persisted its own graph snapshot + traversal
          // edges; attach them to the matching query so a reloaded conversation
          // lays out the same picture it showed while streaming.
          const flowByQueryId = new Map<
            string,
            { graph?: GraphPayload; edges?: EdgePayload[]; preset_id?: string }
          >();
          let lastGraph: GraphPayload | null = null;
          let lastPreset = "canonical";
          for (const entry of rawRebuild) {
            if (
              entry?.role === "assistant" &&
              typeof entry.query_id === "string"
            ) {
              const g = entry.graph as GraphPayload | undefined;
              const e = entry.edges as EdgePayload[] | undefined;
              const p = entry.preset_id as string | undefined;
              flowByQueryId.set(entry.query_id, {
                graph: g,
                edges: e,
                preset_id: p,
              });
              if (g) lastGraph = g;
              if (p) lastPreset = p;
            }
          }

          const prebuiltQueries: { [key: string]: Query } = {};
          let queryIndex = 0;
          for (const query of queries) {
            const newQuery: Query = createNewQuery(
              conversationId,
              (query.payload as UserPromptPayload).prompt,
              query.query_id,
              conversations
            );
            const flow = flowByQueryId.get(query.query_id);
            prebuiltQueries[query.query_id] = {
              ...newQuery,
              index: queryIndex++,
              graph: flow?.graph ?? null,
              edges: flow?.edges ?? [],
            };
          }

          const newConversation: Conversation = {
            enabled_collections: (collections ?? []).reduce(
              (acc, c) => ({ ...acc, [c.name]: true }),
              {}
            ),
            id: conversationId,
            name: conversationName,
            // Prefer the freshly fetched canonical graph; fall back to the last
            // persisted snapshot when /init/tree is unavailable.
            graph: initialGraph ?? lastGraph,
            preset_id: graphData?.preset_id ?? lastPreset,
            queries: prebuiltQueries,
            current: "",
            initialized: true,
            error: false,
            timestamp: timestamp,
          };

          setConversations((prevConversations) => [
            ...prevConversations,
            newConversation,
          ]);

          // Always replay messages regardless of treeNode.
          // 'completed' → finishQuery only (skip suggestion API calls for history).
          // 'status'    → skip (avoids "Processing…" on finished conversations).
          for (const message of normalizedRebuild) {
            try {
              if (message.type === "completed") {
                finishQuery(message.conversation_id, message.query_id);
              } else if (message.type !== "status") {
                handleWebsocketMessage(message);
              }
            } catch { /* malformed message — skip */ }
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

  const addConversation = async (
    user_id: string
  ): Promise<Conversation | null> => {
    if (!user_id?.trim()) {
      return null;
    }

    if (creatingNewConversation) return null;

    const conversation_id = uuidv4();
    setCreatingNewConversation(true);
    const [graphData] = await Promise.all([
      getInitialGraph(user_id, conversation_id),
    ]);

    if (graphData === null || collections === null || graphData.graph === null) {
      setCreatingNewConversation(false);
      return null;
    }

    const newConversation: Conversation = {
      ...initialConversation,
      id: conversation_id,
      timestamp: new Date(),
      graph: graphData.graph,
      preset_id: graphData.preset_id ?? "canonical",
      enabled_collections: collections.reduce(
        (acc, c) => ({ ...acc, [c.name]: true }),
        {}
      ),
    };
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
    deleteConversation(id || "", conversation_id)
      .catch(() => undefined)
      .finally(() => {
        queryClient.invalidateQueries({ queryKey: conversationKeys.list(id || "") });
        queryClient.removeQueries({
          queryKey: conversationKeys.detail(id || "", conversation_id),
        });
      });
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
        new Date(preview?.last_update_time ?? Date.now())
      );
    }
    setCurrentConversation(conversationId);

    // Also update URL so refresh/back works (pushState → history entry added)
    changePage("chat", { conversation: conversationId }, false);
  };

  const setConversationStatus = (status: string, conversationId: string) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          return { ...c, current: status };
        }
        return c;
      })
    );
  };

  const setConversationTitle = async (
    title: string,
    conversationId: string
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          return { ...c, name: title };
        }
        return c;
      })
    );
    setConversationPreviews((prev) => ({
      ...prev,
      [conversationId]: {
        title: title,
        last_update_time: new Date().toISOString(),
      },
    }));
  };

  const setAllConversationStatuses = (status: string) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => ({ ...c, current: status }))
    );
  };

  const addSuggestionToConversation = async (
    conversationId: string,
    queryId: string,
    user_id: string
  ) => {
    // user_id may be empty (e.g. session not yet resolved) — the backend handles
    // empty user_id gracefully by generating generic suggestions without history.
    const auth_key = "";
    // Pass enabled collection names so the LLM can generate collection-aware suggestions
    const currentConv = conversations.find((c) => c.id === conversationId);
    const collectionNames = Object.entries(currentConv?.enabled_collections ?? {})
      .filter(([, enabled]) => enabled)
      .map(([name]) => name)
      .join(", ");

    const data: SuggestionPayload = await getSuggestions(
      user_id,
      conversationId,
      auth_key,
      collectionNames,
      prefs.language
    );
    if (data.error) {
      console.error("[addSuggestionToConversation] Backend error:", data.error);
    }
    const newMessage: Message = {
      type: "suggestion",
      id: uuidv4(),
      conversation_id: conversationId,
      query_id: queryId,
      user_id: user_id,
      payload: {
        error: data.error ?? "",
        suggestions: data.suggestions,
      },
    };
    addMessageToConversation([newMessage], conversationId, queryId);
  };

  const addMessageToConversation = (
    messages: Message[],
    conversationId: string,
    queryId: string
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          if (!c.queries[queryId]) {
            console.warn(
              `Query ${queryId} not found in conversation ${conversationId} ${JSON.stringify(
                Object.keys(c.queries)
              )}`
            );
            return c;
          }
          return {
            ...c,
            initialized: true,
            queries: {
              ...c.queries,
              [queryId]: {
                ...c.queries[queryId],
                messages: [...c.queries[queryId].messages, ...messages],
              },
            },
          };
        }
        return c;
      })
    );
  };

  const getAllEnabledCollections = () => {
    // Return enabled collections for the CURRENT conversation only.
    // Using all conversations caused duplicates when multiple conversations
    // shared the same collection (e.g. GPU_servizi_about_vision × 2),
    // which broke the backend BM25 query path.
    const current = conversations.find((c) => c.id === currentConversation);
    if (!current) return [];
    return Object.entries(current.enabled_collections || {})
      .filter(([, enabled]) => enabled === true)
      .map(([name]) => name);
  };

  const initializeEnabledCollections = (
    collections: { [key: string]: boolean },
    collection_id: string
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === collection_id) {
          return { ...c, enabled_collections: collections };
        }
        return c;
      })
    );
  };

  const toggleCollectionEnabled = (
    collection_id: string,
    conversationId: string
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          const new_enabled_collections = {
            ...c.enabled_collections,
            [collection_id]: !c.enabled_collections[collection_id],
          };
          return {
            ...c,
            enabled_collections: new_enabled_collections,
          };
        }
        return c;
      })
    );
  };

  const triggerAllCollections = (conversationId: string, enable: boolean) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          // Every collection that exists, not only the names this conversation
          // happens to remember: enabled_collections is seeded when the
          // conversation is built, so a collection imported afterwards was
          // missing from the map and "select all" left it untouched.
          const names = new Set([
            ...Object.keys(c.enabled_collections ?? {}),
            ...(collections ?? []).map((col) => col.name),
          ]);
          return {
            ...c,
            enabled_collections: Object.fromEntries(
              [...names].map((name) => [name, enable])
            ),
          };
        }
        return c;
      })
    );
  };

  // Flow-view state lives on each Query, never in its transcript. The backend
  // emits the available `graph` once per turn and one `edge` per hop; both are
  // routed here and stored on the query so the canvas can rebuild the traversal
  // (and a reloaded conversation replays the same picture from persistence).
  const setGraphForQuery = (
    conversationId: string,
    queryId: string,
    graph: GraphPayload
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId && c.queries[queryId]) {
          return {
            ...c,
            queries: {
              ...c.queries,
              [queryId]: { ...c.queries[queryId], graph },
            },
          };
        }
        return c;
      })
    );
  };

  const addEdgeToQuery = (
    conversationId: string,
    queryId: string,
    edge: EdgePayload
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId && c.queries[queryId]) {
          const q = c.queries[queryId];
          // Only the first edge of a turn carries reset semantics — it starts
          // the traversal fresh; later hops append to it.
          const edges = edge.reset_tree ? [edge] : [...(q.edges ?? []), edge];
          return {
            ...c,
            queries: { ...c.queries, [queryId]: { ...q, edges } },
          };
        }
        return c;
      })
    );
  };

  const createNewQuery = (
    conversationId: string,
    query: string,
    query_id: string,
    prevConversations: Conversation[],
    messages: Message[] = []
  ) => {
    const newMessage: Message = {
      type: "User",
      id: uuidv4(),
      query_id: query_id,
      conversation_id: conversationId,
      user_id: id || "",
      payload: {
        type: "text",
        metadata: {},
        code: {
          language: "",
          title: "",
          text: "",
        },
        objects: [query],
      },
    };
    const newQuery: Query = {
      id: query_id,
      query: query,
      finished: false,
      query_start: new Date(),
      query_end: null,
      feedback: null,
      NER: null,
      index:
        prevConversations.find((c) => c.id === conversationId)?.queries[
          query_id
        ]?.index ??
        Object.keys(
          prevConversations.find((c) => c.id === conversationId)?.queries ?? {}
        ).length,
      messages: [newMessage, ...messages],
    };

    return newQuery;
  };

  const addQueryToConversation = (
    conversationId: string,
    query: string,
    query_id: string
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        const newQuery = createNewQuery(
          conversationId,
          query,
          query_id,
          prevConversations
        );
        if (c.id === conversationId) {
          return { ...c, queries: { ...c.queries, [query_id]: newQuery } };
        }
        return c;
      })
    );
  };

  const finishQuery = (conversationId: string, queryId: string) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId && c.queries[queryId]) {
          return {
            ...c,
            queries: {
              ...c.queries,
              [queryId]: {
                ...c.queries[queryId],
                finished: true,
                query_end: new Date(),
                // Finalize the stream: nothing inside a finished turn is still
                // being written. Mapping over the whole list also clears a
                // stale flag on messages adopted from a persisted transcript.
                messages: c.queries[queryId].messages.map((m) =>
                  m.streamed ? { ...m, streamed: false } : m
                ),
              },
            },
          };
        }
        return c;
      })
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
      prevConversations.map((c) => {
        if (c.id === conversationId && c.queries[queryId]) {
          return {
            ...c,
            queries: {
              ...c.queries,
              [queryId]: {
                ...c.queries[queryId],
                query_end: new Date(),
                messages: c.queries[queryId].messages.map((m) =>
                  m.streamed ? { ...m, streamed: false } : m
                ),
              },
            },
          };
        }
        return c;
      })
    );
  };

  const updateNERForQuery = (
    conversationId: string,
    queryId: string,
    NER: NERPayload
  ) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId && c.queries[queryId]) {
          return {
            ...c,
            queries: {
              ...c.queries,
              [queryId]: { ...c.queries[queryId], NER: NER },
            },
          };
        }
        return c;
      })
    );
  };

  const updateFeedbackForQuery = async (
    conversationId: string,
    queryId: string,
    feedback: number
  ) => {
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation || conversation.error) return;

    if (conversation.queries[queryId].feedback === feedback) {
      await deleteFeedback(id || "", conversationId, queryId);
      setConversations((prevConversations) => {
        const newConversations = prevConversations.map((c) => {
          if (c.id === conversationId && c.queries[queryId]) {
            return {
              ...c,
              queries: {
                ...c.queries,
                [queryId]: { ...c.queries[queryId], feedback: null },
              },
            };
          }
          return c;
        });
        return newConversations;
      });
    } else {
      handleAddFeedback(id || "", conversationId, queryId, feedback);
      setConversations((prevConversations) => {
        const newConversations = prevConversations.map((c) => {
          if (c.id === conversationId && c.queries[queryId]) {
            return {
              ...c,
              queries: {
                ...c.queries,
                [queryId]: { ...c.queries[queryId], feedback },
              },
            };
          }
          return c;
        });
        return newConversations;
      });
    }
  };

  const handleAddFeedback = async (
    user_id: string,
    conversation_id: string,
    query_id: string,
    feedback: number
  ) => {
    const data: BasePayload = await addFeedback(
      user_id,
      conversation_id,
      query_id,
      feedback
    );
    return data;
  };

  const handleAllConversationsError = () => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => ({ ...c, error: true }))
    );
  };

  const handleConversationError = (conversationId: string) => {
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (c.id === conversationId) {
          return { ...c, error: true };
        }
        return c;
      })
    );
  };

  const handleWebsocketMessage = (message: Message | null | undefined) => {
    if (!message) return;
    if (process.env.NODE_ENV === "development") {
      console.log("Handling message type:", message.type);
    }
    if (message.type === "status") {
      const payload = message.payload as TextPayload;
      setConversationStatus(payload.text, message.conversation_id);
    } else if (message.type === "title") {
      const payload = message.payload as TitlePayload;
      setConversationTitle(payload.title, message.conversation_id);
    } else if (message.type === "ner") {
      const payload = message.payload as NERPayload;
      updateNERForQuery(message.conversation_id, message.query_id, payload);
    } else if (message.type === "completed") {
      setConversationStatus("", message.conversation_id);
      finishQuery(message.conversation_id, message.query_id);
      addSuggestionToConversation(
        message.conversation_id,
        message.query_id,
        message.user_id
      );
    } else if (message.type === "graph") {
      // Store on the query, then stop: graph/edge never enter the transcript.
      setGraphForQuery(
        message.conversation_id,
        message.query_id,
        message.payload as GraphPayload
      );
    } else if (message.type === "edge") {
      addEdgeToQuery(
        message.conversation_id,
        message.query_id,
        message.payload as EdgePayload
      );
    } else if (message.stream_end) {
      // End-of-stream marker: it carries no text, so it must not become a
      // transcript entry — it only closes the stream it terminates.
      endAnswerStream(message.conversation_id, message.query_id);
    } else {
      if (
        [
          "error",
          "tree_timeout_error",
          "rate_limit_error",
          "authentication_error",
        ].includes(message.type)
      ) {
        handleConversationError(message.conversation_id);
        finishQuery(message.conversation_id, message.query_id);
        setConversationStatus("", message.conversation_id);
      }

      if (message.type === "rate_limit_error") {
        enableRateLimitDialog();
      }
      // A streamed answer chunk is live while the turn is open. Everything else
      // — result cards, errors, suggestions — is final the moment it arrives.
      // `streamed` used to be declared on Message and never written, so the one
      // reader of it (the reasoning pulse) could never fire.
      const liveChunk =
        message.type === "text" &&
        (message.payload as { type?: string })?.type === "response";
      addMessageToConversation(
        [liveChunk ? { ...message, streamed: true } : message],
        message.conversation_id,
        message.query_id
      );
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
  const currentSuggestions = useMemo<string[]>(() => {
    const conv = conversations.find((c) => c.id === currentConversation);
    if (!conv) return [];
    const allMessages = Object.values(conv.queries).flatMap((q) => q.messages);
    const last = [...allMessages].reverse().find((m) => m.type === "suggestion");
    return (last?.payload as SuggestionPayload)?.suggestions ?? [];
  }, [conversations, currentConversation]);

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
    await saveConversation(id, conversationId, trimmed, []);
  };

  useEffect(() => {
    if (!collections) return;
    setConversations((prevConversations) =>
      prevConversations.map((c) => {
        if (
          !c.enabled_collections ||
          Object.keys(c.enabled_collections).length === 0
        ) {
          return {
            ...c,
            enabled_collections: collections.reduce(
              (acc, c) => ({ ...acc, [c.name]: true }),
              {}
            ),
          };
        }
        return c;
      })
    );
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
    const pageParam = searchParams.get("page");
    const onWorkspace = isAppPathname(pathname) || pathname === "/";
    const isChatPageOrRoot = onWorkspace && (pageParam === "chat" || pageParam === null);

    if (process.env.NODE_ENV === "development") {
      console.log("Conversation selection logic:", {
        isChatPageOrRoot,
        initial_ref: initial_ref.current,
        conversationPreviews: Object.keys(conversationPreviews).length,
        id: !!id,
        currentConversation,
      });
    }

    if (
      isChatPageOrRoot &&
      initial_ref.current &&
      id &&
      Object.keys(conversationPreviews).length > 0
    ) {
      // Skip if a programmatic selectConversation() just ran — searchParams is stale
      if (programmaticSelectRef.current) {
        programmaticSelectRef.current = false;
        return;
      }

      const conversationId = searchParams.get("conversation");

      if (conversationId) {
        // Handle specific conversation ID in URL
        if (conversationId === currentConversation) {
          return;
        }
        if (!conversationPreviews[conversationId]) {
          // Conversation not found - select latest existing one
          const latestConversationId = Object.entries(
            conversationPreviews
          ).sort(
            ([, a], [, b]) =>
              new Date(b.last_update_time).getTime() -
              new Date(a.last_update_time).getTime()
          )[0][0];
          changePage("chat", { conversation: latestConversationId }, true);
          return;
        }
        const conversation = conversations.find((c) => c.id === conversationId);
        const conversationName = conversationPreviews[conversationId].title;

        if (!conversation) {
          retrieveConversation(
            conversationId,
            conversationName,
            new Date(conversationPreviews[conversationId].last_update_time)
          );
        }
        setCurrentConversation(conversationId);
      } else {
        // No conversation ID in URL - auto-select the most recent conversation.
        // replaceState (used by changePage) does NOT trigger useSearchParams to
        // update, so we must also call setCurrentConversation directly here —
        // otherwise currentConversation stays null and sendQuery silently bails.
        const latestConversationId = Object.entries(conversationPreviews).sort(
          ([, a], [, b]) =>
            new Date(b.last_update_time).getTime() -
            new Date(a.last_update_time).getTime()
        )[0][0];

        if (latestConversationId !== currentConversation) {
          // Load conversation data into memory if it hasn't been fetched yet
          const alreadyLoaded = conversations.find(
            (c) => c.id === latestConversationId
          );
          if (!alreadyLoaded) {
            const preview = conversationPreviews[latestConversationId];
            retrieveConversation(
              latestConversationId,
              preview?.title ?? "New Conversation",
              new Date(preview?.last_update_time ?? Date.now())
            );
          }
          setCurrentConversation(latestConversationId);
          changePage("chat", { conversation: latestConversationId }, true);
        }
      }
    }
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
