"use client";

import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { asApiError, isRecord } from "./eden";
import type {
  ConversationPayload,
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
