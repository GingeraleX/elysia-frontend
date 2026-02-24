import { TreeConfigPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

export async function newTreeConfig(
  user_id: string | null | undefined,
  conversation_id: string | null | undefined
): Promise<TreeConfigPayload> {
  if (!user_id || !conversation_id) {
    return { error: "No user id or conversation id", config: null };
  }
  const { data, error } = await api
    .tree.config({ user_id })({ conversation_id })
    .new.post({});
  if (error) return { error: asApiError(error).message, config: null };
  if (!isRecord(data)) return { error: "Malformed tree config", config: null };
  return data as unknown as TreeConfigPayload;
}
