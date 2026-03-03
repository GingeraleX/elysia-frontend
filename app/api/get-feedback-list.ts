import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import type { FeedbackItem } from "@/app/components/types";

export type FeedbackFilterValue =
  | "all"
  | "positive"
  | "negative"
  | "very_positive";

export type FeedbackListPayload = {
  properties: { [key: string]: string };
  items: FeedbackItem[];
  total_feedback: number;
  error?: string;
};

const emptyPayload = (error: string): FeedbackListPayload => ({
  properties: {},
  items: [],
  total_feedback: 0,
  error,
});

/** Shape the backend may send before defaults are applied. */
type RawFeedbackItem = Partial<FeedbackItem> & { [key: string]: unknown };

/**
 * Fill in the fields a vote can legitimately lack — a vote whose conversation
 * transcript is gone has no prompt, timeline or model names to show.
 */
const normalizeItem = (item: RawFeedbackItem): FeedbackItem => ({
  query_id: item.query_id ?? "",
  conversation_id: item.conversation_id ?? "",
  user_id: item.user_id ?? "",
  feedback: Number(item.feedback ?? 0),
  feedback_date: item.feedback_date ?? "",
  user_prompt: item.user_prompt ?? "",
  time_taken_seconds: Number(item.time_taken_seconds ?? 0),
  base_lm_used: item.base_lm_used ?? "—",
  complex_lm_used: item.complex_lm_used ?? "—",
  conversation_history: item.conversation_history ?? [],
  action_information: item.action_information ?? [],
  route: item.route ?? [],
  tasks_completed: item.tasks_completed ?? [],
  current_message: item.current_message ?? "",
  initialisation: item.initialisation ?? "",
});

/**
 * Fetch one page of feedback with the transcript snapshot it was cast on.
 *
 * Backed by GET /feedback/list, which reads the Feedback class directly — the
 * records are not a tenant collection, so the generic /collections viewer
 * cannot see them (and hides guest votes behind its membership gate).
 *
 * The backend scopes the list to the caller's tenant automatically; `scope:
 * "all"` asks for every tenant and is only honoured for OWNER accounts.
 */
export async function getFeedbackList(
  page_number: number,
  page_size: number,
  sort_on: string,
  ascending: boolean,
  filter: FeedbackFilterValue,
  scope: "tenant" | "all" = "tenant"
): Promise<FeedbackListPayload> {
  const startTime = performance.now();
  try {
    const { data: payload, error } = await api.feedback.list.get({
      query: {
        page: String(Math.max(page_number, 1)),
        page_size: String(page_size),
        sort_on,
        ascending: String(ascending),
        filter,
        ...(scope === "all" ? { scope: "all" } : {}),
      },
    });
    if (error) return emptyPayload(asApiError(error).message);
    const data: FeedbackListPayload = isRecord(payload)
      ? (payload as unknown as FeedbackListPayload)
      : emptyPayload("Malformed feedback list");

    const rawItems = (data?.items ?? []) as unknown as RawFeedbackItem[];

    return {
      properties: data?.properties ?? {},
      items: rawItems.map(normalizeItem),
      total_feedback: data?.total_feedback ?? 0,
      error: data?.error ?? "",
    };
  } catch (error) {
    console.error(
      "Get Feedback list error:",
      error instanceof Error ? error.message : String(error)
    );
    return emptyPayload("Failed to load feedback");
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `get feedback list took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}
