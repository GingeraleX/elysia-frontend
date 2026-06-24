import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { asApiError, isRecord } from "@/lib/queries/eden";
import type { Action, FeedbackItem, TaskCompleted } from "@/components/types";
import type { DebugMessage } from "@/features/debugging/types";
import { list, mapOf, iso } from "@/lib/queries/narrow";

export type FeedbackFilterValue = "all" | "positive" | "negative" | "very_positive";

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

/** Shape the backend may send before defaults are applied: a plain record. */
type RawFeedbackItem = Record<string, unknown>;

const textOf = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : fallback;

const numberOf = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;

const arrayOf = <T>(value: unknown, check: (item: unknown) => item is T): T[] =>
  Array.isArray(value) ? value.filter(check) : [];

const isMessage = (value: unknown): value is DebugMessage =>
  isRecord(value) && typeof value.role === "string" && typeof value.content === "string";

const isTask = (value: unknown): value is TaskCompleted => isRecord(value);
const isAction = (value: unknown): value is Action => isRecord(value);

/**
 * Fill in the fields a vote can legitimately lack — a vote whose conversation
 * transcript is gone has no prompt, timeline or model names to show.
 */
const normalizeItem = (item: RawFeedbackItem): FeedbackItem => ({
  query_id: textOf(item.query_id),
  conversation_id: textOf(item.conversation_id),
  user_id: textOf(item.user_id),
  feedback: numberOf(item.feedback),
  // Eden revives ISO strings into Date objects; iso() reads both forms back to
  // the wire string, where a string-only read would drop the date to "".
  feedback_date: iso(item.feedback_date),
  user_prompt: textOf(item.user_prompt),
  time_taken_seconds: numberOf(item.time_taken_seconds),
  base_lm_used: textOf(item.base_lm_used, "—"),
  complex_lm_used: textOf(item.complex_lm_used, "—"),
  conversation_history: arrayOf(item.conversation_history, isMessage),
  action_information: arrayOf(item.action_information, isAction),
  route: arrayOf(item.route, (entry): entry is string => typeof entry === "string"),
  tasks_completed: arrayOf(item.tasks_completed, isTask),
  current_message: textOf(item.current_message),
  initialisation: textOf(item.initialisation),
});

/**
 * Fetch one page of feedback with the transcript snapshot it was cast on.
 *
 * Backed by GET /feedback/list, which reads the Feedback class directly — the
 * records are not a tenant collection, so the generic /collections viewer
 * cannot see them (and hides guest votes behind its membership gate).
 *
 * The backend scopes the list to the caller's tenant — read from the bearer
 * token these headers carry — automatically; `scope: "all"` asks for every
 * tenant and is only honoured for OWNER accounts. Without the token the list
 * would fall back to the showcase tenant and disagree with the admin summary.
 */
export async function getFeedbackList(
  page_number: number,
  page_size: number,
  sort_on: string,
  ascending: boolean,
  filter: FeedbackFilterValue,
  scope: "tenant" | "all" = "tenant",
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
      headers: authHeaders(),
    });
    if (error) return emptyPayload(asApiError(error).message);
    if (!isRecord(payload)) return emptyPayload("Malformed feedback list");

    return {
      properties: mapOf(payload.properties, (value) => (typeof value === "string" ? value : null)),
      items: list(payload.items, (item) => (isRecord(item) ? normalizeItem(item) : null)),
      total_feedback: typeof payload.total_feedback === "number" ? payload.total_feedback : 0,
      error: typeof payload.error === "string" ? payload.error : "",
    };
  } catch (error) {
    console.error(
      "Get Feedback list error:",
      error instanceof Error ? error.message : String(error),
    );
    return emptyPayload("Failed to load feedback");
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(`get feedback list took ${(performance.now() - startTime).toFixed(2)}ms`);
    }
  }
}
