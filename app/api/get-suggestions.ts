import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { SuggestionPayload } from "@/app/types/chat";

export async function getSuggestions(
  user_id: string,
  conversation_id: string,
  auth_key: string,
  collection_names?: string,
  locale?: string,
) {
  const { data, error } = await api.util.follow_up_suggestions.post({
    user_id,
    conversation_id,
    auth_key,
    collection_names: collection_names ?? "",
    locale: locale ?? "",
  });
  if (error) {
    return { suggestions: [], error: asApiError(error).message };
  }
  if (!isRecord(data)) {
    return { suggestions: [], error: "Malformed suggestions" };
  }
  return data as unknown as SuggestionPayload;
}
