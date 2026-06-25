"use client";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { conversationPageRequest } from "@enviria/contracts";
import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { asApiError, edenDelete, isRecord } from "./eden";
import { iso, list, mapOf, nullableStr, num, rec, str, stringPair } from "./narrow";
import type { GraphNode, GraphPayload } from "@enviria/contracts";
import type {
  ConversationPayload,
  GraphInitPayload,
  SavedConversationPayload,
  SavedTreeData,
} from "@/domain/payloads";
import { isMessageType, type RebuildEntry } from "@/domain/chat";

/**
 * One persisted transcript entry, or nothing.
 *
 * The backend persists a turn in the compact role format — `{ role, content,
 * query_id }` — and that is the shape every persisted conversation carries. A
 * full `Message` is the older shape, and the replay reader understands both, so
 * both have to survive this boundary: a reader that keeps only the message
 * shape silently empties every conversation the backend has ever written.
 *
 * Which roles are worth showing is the replay reader's decision —
 * `conversation/rebuild` skips a role it does not know — so this only decides
 * the shape of a row.
 */
function isRebuildEntry(value: unknown): value is RebuildEntry {
  if (!isRecord(value)) return false;
  // A persisted turn: the role format the backend writes.
  if (typeof value.role === "string") return true;
  // A full Message: the older persisted shape.
  return isMessageType(value.type);
}

/** One sidebar row: a conversation whose title and timestamp the list renders. */
function asSavedTree(value: unknown): SavedTreeData | null {
  if (!isRecord(value)) return null;
  return { title: str(value.title), last_update_time: iso(value.last_update_time) };
}

/** One graph node, field by field, so a renamed label cannot reach the canvas. */
function asGraphNode(value: unknown): GraphNode | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  if (!id) return null;
  return {
    id,
    name: str(value.name),
    description: nullableStr(value.description),
    instruction: nullableStr(value.instruction),
    is_branch: value.is_branch === true,
    is_root: value.is_root === true,
  };
}

/** The graph a conversation opens on, or null when the route sent none. */
function asGraphPayload(value: unknown): GraphPayload | null {
  if (!isRecord(value)) return null;
  const nodes: Record<string, GraphNode> = {};
  for (const [key, raw] of Object.entries(rec(value.nodes))) {
    const node = asGraphNode(raw);
    if (node) nodes[key] = node;
  }
  return {
    nodes,
    edges: list(value.edges, stringPair),
  };
}

export const conversationKeys = {
  list: (userId: string) => ["conversations", userId] as const,
  /** One page of the list. The list key above is its prefix, so one
   * invalidation reaches every page a reader has loaded. */
  page: (userId: string, offset: number) => ["conversations", userId, offset] as const,
  detail: (userId: string, conversationId: string) =>
    ["conversation", userId, conversationId] as const,
};

/**
 * One page of a caller's saved conversations, newest first.
 *
 * The backend answers with a bare `Response`, so the payload is narrowed here
 * once instead of at every call site. A failure keeps the old contract: an
 * empty page plus the message, so the sidebar renders rather than throwing.
 *
 * The page is part of the key, not a parameter the cache ignores: two pages of
 * one history are two different answers, and a cache that served the first for
 * the second would show the reader the same fifty rows forever.
 */
export function savedConversationsQuery(userId: string, offset = 0) {
  const page = conversationPageRequest({ offset });
  return queryOptions({
    queryKey: conversationKeys.page(userId, page.offset),
    queryFn: async (): Promise<SavedConversationPayload> => {
      const { data, error } = await api.db({ user_id: userId }).saved_trees.get({
        query: { limit: page.limit, offset: page.offset },
        headers: authHeaders(),
      });
      const empty = { trees: {}, total: 0, ...page };
      if (error) {
        return { ...empty, error: asApiError(error).message };
      }
      if (!isRecord(data) || !isRecord(data.trees)) {
        return { ...empty, error: "" };
      }
      return {
        ...(typeof data.error === "string" ? { error: data.error } : {}),
        trees: mapOf(data.trees, (tree) => (tree === null ? null : asSavedTree(tree))),
        total: num(data.total),
        ...page,
      } satisfies SavedConversationPayload;
    },
    staleTime: 10_000,
  });
}

export function conversationQuery(userId: string, conversationId: string) {
  return queryOptions({
    queryKey: conversationKeys.detail(userId, conversationId),
    queryFn: async (): Promise<ConversationPayload> => {
      const { data, error } = await api
        .db({ user_id: userId })
        .load_tree({ conversation_id: conversationId })
        .get({ headers: authHeaders() });
      if (error) {
        return {
          rebuild: [],
          feedback: {},
          error: `Error fetching saved conversation ${conversationId}: ${asApiError(error).message}`,
        };
      }
      if (!isRecord(data) || !Array.isArray(data.rebuild)) {
        return { rebuild: [], feedback: {}, error: "" };
      }
      // Rows that are neither a persisted turn nor a message are dropped rather
      // than asserted: the reader used to hand the whole envelope over as
      // `data as unknown as ConversationPayload`, so a number or a malformed row
      // went straight into the transcript and failed later, at render time.
      return {
        rebuild: data.rebuild.filter(isRebuildEntry),
        // The ratings the reader cast, by turn. Zero is a rating, so only a
        // value that is not a number is dropped.
        feedback: mapOf(data.feedback, (value) => (typeof value === "number" ? value : null)),
        ...(typeof data.error === "string" ? { error: data.error } : {}),
      };
    },
  });
}

export const conversationGraphKey = (userId: string, conversationId: string) =>
  ["conversation-graph", userId, conversationId] as const;

/**
 * The canonical graph a conversation opens on.
 *
 * The node labels are localized server-side, so the locale is part of the
 * request rather than the client re-labelling anything.
 */
export function initializeGraphQuery(userId: string, conversationId: string, locale?: string) {
  return queryOptions({
    queryKey: [...conversationGraphKey(userId, conversationId), locale ?? ""] as const,
    queryFn: async (): Promise<GraphInitPayload> => {
      const { data, error } = await api.init
        .tree({ user_id: userId })({ conversation_id: conversationId })
        .post(
          { low_memory: false },
          { headers: { ...authHeaders(), ...(locale ? { "Accept-Language": locale } : {}) } },
        );
      if (error) {
        return { conversation_id: conversationId, graph: null, error: asApiError(error).message };
      }
      if (!isRecord(data)) {
        return { conversation_id: conversationId, graph: null, error: "" };
      }
      const presetId = typeof data.preset_id === "string" ? data.preset_id : undefined;
      return {
        conversation_id: str(data.conversation_id, conversationId),
        graph: asGraphPayload(data.graph),
        ...(presetId ? { preset_id: presetId } : {}),
        ...(typeof data.error === "string" ? { error: data.error } : {}),
      } satisfies GraphInitPayload;
    },
  });
}

/** Title-only or full save. Invalidates the sidebar list on success. */
export function useSaveConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      userId: string;
      conversationId: string;
      title: string;
      rebuild: unknown[];
    }) => {
      const { data, error } = await api
        .db({ user_id: input.userId })
        .save_tree({ conversation_id: input.conversationId })
        .post({ title: input.title, rebuild: input.rebuild }, { headers: authHeaders() });
      if (error) throw asApiError(error);
      return data;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.list(input.userId) });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { userId: string; conversationId: string }) => {
      const { data, error } = await edenDelete(
        api.db({ user_id: input.userId }).delete_tree({ conversation_id: input.conversationId }),
      );
      if (error) throw asApiError(error);
      return data;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: conversationKeys.list(input.userId) });
      queryClient.removeQueries({
        queryKey: conversationKeys.detail(input.userId, input.conversationId),
      });
    },
  });
}
