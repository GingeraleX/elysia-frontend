"use client";

import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { asApiError } from "./eden";
import { num, rec } from "./narrow";
import type { BasePayload } from "@/domain/payloads";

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

/**
 * The admin evaluation summary — every vote cast by the space's members, rolled
 * up for the chart. Tenant-scoped and gated to tenant admins by the backend; the
 * hub only mounts the section for an admin, so the query needs no extra gate.
 */
export interface FeedbackSummary {
  total: number;
  byValue: { positive: number; negative: number; superpositive: number };
  byDate: {
    day: string;
    mean: number;
    count: number;
    positive: number;
    negative: number;
    superpositive: number;
  }[];
}

export function asFeedbackSummary(data: unknown): FeedbackSummary {
  const body = rec(data);
  const byValue = rec(body.feedback_by_value);
  const byDate = Object.entries(rec(body.feedback_by_date))
    .map(([day, value]) => {
      const d = rec(value);
      return {
        day,
        mean: num(d.mean),
        count: num(d.count),
        positive: num(d.positive),
        negative: num(d.negative),
        superpositive: num(d.superpositive),
      };
    })
    .sort((a, b) => a.day.localeCompare(b.day));
  return {
    total: num(body.total_feedback),
    byValue: {
      positive: num(byValue.positive),
      negative: num(byValue.negative),
      superpositive: num(byValue.superpositive),
    },
    byDate,
  };
}

export const feedbackKeys = {
  summary: () => ["feedback", "summary"] as const,
};

export function feedbackSummaryQuery() {
  return queryOptions({
    queryKey: feedbackKeys.summary(),
    queryFn: async () => {
      const { data, error } = await api.admin.feedback.summary.get({ headers: authHeaders() });
      if (error) throw asApiError(error);
      return asFeedbackSummary(data);
    },
    staleTime: 60_000,
  });
}

export function useFeedbackSummary() {
  return useQuery(feedbackSummaryQuery());
}
