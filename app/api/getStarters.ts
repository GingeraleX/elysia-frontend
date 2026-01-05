import { host } from "@/app/components/host";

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
  try {
    const response = await fetch(`${host}/util/starters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id, collection_names, locale: locale ?? "", refresh }),
    });

    if (!response.ok) {
      return { starters: [], error: `starters ${response.status}` };
    }

    const data = (await response.json()) as { starters?: string[]; error?: string };
    const starters = Array.isArray(data.starters)
      ? data.starters.filter((s) => typeof s === "string" && s.trim().length > 0)
      : [];
    return { starters, error: data.error ?? "" };
  } catch (error) {
    return {
      starters: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
