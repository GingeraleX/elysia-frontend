import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

/**
 * Starter questions for an empty chat.
 *
 * The backend has the tenant's fields and sample rows, so it can propose short
 * cross-collection questions instead of "What trends can you identify in
 * <collection>?". Returns an empty list when it has nothing usable — the
 * caller keeps its localized fallback questions.
 *
 * `refresh` bypasses the backend's short-lived cache, so pressing Regenerate
 * asks the model again instead of replaying the same four chips.
 */
export async function getStarters(
  user_id: string,
  collection_names: string,
  locale?: string,
  refresh: boolean = false,
): Promise<{ starters: string[]; error: string }> {
  const { data, error } = await api.util.starters.post({
    user_id,
    collection_names,
    locale: locale ?? "",
    refresh,
  });
  if (error) return { starters: [], error: asApiError(error).message };
  const body: Record<string, unknown> = isRecord(data)
    ? (data as Record<string, unknown>)
    : {};
  const starters = Array.isArray(body.starters)
    ? (body.starters as unknown[]).filter(
        (s): s is string => typeof s === "string" && s.trim().length > 0,
      )
    : [];
  return { starters, error: typeof body.error === "string" ? body.error : "" };
}
