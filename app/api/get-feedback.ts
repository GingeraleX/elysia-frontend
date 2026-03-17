import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { FeedbackMetadata } from "@/app/components/types";
import { authHeaders } from "@/app/lib/auth-headers";
import { mapOf, num, rec } from "@/lib/queries/narrow";

export async function getFeedback(
  user_id: string | null | undefined
): Promise<FeedbackMetadata> {
  const empty: FeedbackMetadata = {
    total_feedback: 0,
    feedback_by_value: { positive: 0, negative: 0, superpositive: 0 },
    feedback_by_date: {},
  };
  if (!user_id) return empty;
  const { data, error } = await api.feedback.metadata({ user_id }).get({
    headers: authHeaders(),
  });
  if (error) {
    console.error("Get Feedback error:", asApiError(error).message);
    return empty;
  }
  if (!isRecord(data)) return empty;
  const body = rec(data);
  return {
    total_feedback: num(body.total_feedback),
    feedback_by_value: {
      positive: num(rec(body.feedback_by_value).positive),
      negative: num(rec(body.feedback_by_value).negative),
      superpositive: num(rec(body.feedback_by_value).superpositive),
    },
    feedback_by_date: mapOf(body.feedback_by_date, (bucket) =>
      isRecord(bucket)
        ? {
            mean: num(bucket.mean),
            count: num(bucket.count),
            positive: num(bucket.positive),
            negative: num(bucket.negative),
            superpositive: num(bucket.superpositive),
          }
        : null
    ),
  };
}
