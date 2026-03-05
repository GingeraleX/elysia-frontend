import { api } from "@/lib/eden";
import { asApiError } from "@/lib/queries/eden";
import { BasePayload } from "@/app/types/payloads";

export async function deleteCollectionMetadata(
  user_id: string,
  collection_name: string,
): Promise<BasePayload> {
  const { error } = await api
    .collections({ user_id })
    .metadata({ collection_name })
    .delete();
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
