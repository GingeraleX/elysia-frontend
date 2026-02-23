"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { asApiError } from "./eden";
import type { BasePayload } from "@/app/types/payloads";

/**
 * Feedback writes.
 *
 * These deliberately do not throw: the caller updates the transcript optimistically
 * and a failed vote must not take the chat down with it, so the failure travels
 * back as `{ error }` exactly as the hand-written client reported it.
 */
export function useAddFeedback() {
  return useMutation({
    mutationFn: async (input: {
      userId: string | null | undefined;
      conversationId: string;
      queryId: string;
      feedback: number;
    }): Promise<BasePayload> => {
      if (!input.userId) return { error: "No user id" };
      const { data, error } = await api.feedback.add.post(
        {
          user_id: input.userId,
          conversation_id: input.conversationId,
          query_id: input.queryId,
          feedback: input.feedback,
        },
        { headers: authHeaders() },
      );
      if (error) return { error: asApiError(error).message || "Failed to add feedback" };
      return (data as BasePayload | null) ?? { error: "" };
    },
  });
}

export function useRemoveFeedback() {
  return useMutation({
    mutationFn: async (input: {
      userId: string | null | undefined;
      conversationId: string;
      queryId: string;
    }): Promise<BasePayload> => {
      if (!input.userId) return { error: "No user id" };
      const { data, error } = await api.feedback.remove.post(
        {
          user_id: input.userId,
          conversation_id: input.conversationId,
          query_id: input.queryId,
        },
        { headers: authHeaders() },
      );
      if (error) return { error: asApiError(error).message || "Failed to delete feedback" };
      return (data as BasePayload | null) ?? { error: "" };
    },
  });
}
