"use client";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import { list, mapOf, nullableStr, rec, str, stringPair } from "./narrow";
import type { GraphNode, GraphPayload } from "@enviria/contracts";
import type {
  ConversationPayload,
  GraphInitPayload,
  SavedConversationPayload,
  SavedTreeData,
} from "@/app/types/payloads";
import { isMessageType, type Message } from "@/app/types/chat";

/**
 * One persisted transcript entry, or nothing.
 *
 * The backend wrote these rows from the same `Message` shape this module
 * imports, so what a reader can check is the discriminator: a `type` outside
 * {@link MESSAGE_TYPES} is something no renderer branch claims, and passing it
 * through as a `Message` (which is what `data as unknown as ConversationPayload`
 * did) handed the transcript elements that could only fail later.
 *
 * The `payload` union behind that discriminator stays unchecked on purpose: it
 * is twelve response shapes, and re-declaring them here is the drift the
 * contracts package exists to prevent. The renderer switches on the same `type`
 * before reading a payload, so a mismatch renders an empty card.
 */
function isStoredMessage(value: unknown): value is Message {
  return isRecord(value) && isMessageType(value.type);
}

/** One sidebar row: a conversation whose title and timestamp the list renders. */
function asSavedTree(value: unknown): SavedTreeData | null {
  if (!isRecord(value)) return null;
  return { title: str(value.title), last_update_time: str(value.last_update_time) };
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
  detail: (userId: string, conversationId: string) =>
    ["conversation", userId, conversationId] as const,
};

/**
 * Saved conversations for one caller.
 *
 * The backend answers with a bare `Response`, so the payload is narrowed here
 * once instead of at every call site. A failure keeps the old contract: an
 * empty list plus the message, so the sidebar renders rather than throwing.
 */
export function savedConversationsQuery(userId: string) {
  return queryOptions({
    queryKey: conversationKeys.list(userId),
    queryFn: async (): Promise<SavedConversationPayload> => {
      const { data, error } = await api
        .db({ user_id: userId })
        .saved_trees.get({ headers: authHeaders() });
      if (error) {
        return { trees: {}, error: asApiError(error).message };
      }
      if (!isRecord(data) || !isRecord(data.trees)) {
        return { trees: {}, error: "" };
      }
      return {
        ...(typeof data.error === "string" ? { error: data.error } : {}),
        trees: mapOf(data.trees, (tree) => (tree === null ? null : asSavedTree(tree))),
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
          error: `Error fetching saved conversation ${conversationId}: ${asApiError(error).message}`,
        };
      }
      if (!isRecord(data) || !Array.isArray(data.rebuild)) {
        return { rebuild: [], error: "" };
      }
      // Elements that are not messages are dropped rather than asserted: a
      // persisted row that lost its `type` cannot be rendered anyway, and a
      // dropped entry is a missing card, not a broken transcript.
      return {
        rebuild: data.rebuild.filter(isStoredMessage),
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
      const { data, error } = await api
        .db({ user_id: input.userId })
        .delete_tree({ conversation_id: input.conversationId })
        .delete({ headers: authHeaders() });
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
