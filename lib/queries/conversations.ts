"use client";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import type {
  ConversationPayload,
  GraphInitPayload,
  SavedConversationPayload,
} from "@/app/types/payloads";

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
      return data as unknown as SavedConversationPayload;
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
      return data as unknown as ConversationPayload;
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
export function initializeGraphQuery(
  userId: string,
  conversationId: string,
  locale?: string,
) {
  return queryOptions({
    queryKey: [...conversationGraphKey(userId, conversationId), locale ?? ""] as const,
    queryFn: async (): Promise<GraphInitPayload> => {
      const { data, error } = await api
        .init.tree({ user_id: userId })({ conversation_id: conversationId })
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
      return data as unknown as GraphInitPayload;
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
