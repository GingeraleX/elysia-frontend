import { api } from "@/lib/eden";
import { asApiError, edenDelete } from "@/lib/queries/eden";
import { BasePayload } from "@/domain/payloads";

export async function deleteCollectionMetadata(
  user_id: string,
  collection_name: string,
): Promise<BasePayload> {
  const { error } = await edenDelete(api.collections({ user_id }).metadata({ collection_name }));
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
