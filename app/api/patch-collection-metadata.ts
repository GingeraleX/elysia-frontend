import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { PatchCollectionMetadataPayload } from "@/app/types/objects";

export async function patchCollectionMetadata(
  userId: string,
  collectionName: string,
  payload: PatchCollectionMetadataPayload,
) {
  const { data, error } = await api
    .collections({ user_id: userId })
    .metadata({ collection_name: collectionName })
    .patch(payload);
  if (error) return { error: asApiError(error).message };
  return isRecord(data) ? data : { error: "" };
}
