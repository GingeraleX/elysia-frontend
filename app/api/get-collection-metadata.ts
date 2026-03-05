import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { MetadataPayload } from "@/app/types/payloads";

export async function getCollectionMetadata(
  user_id: string,
  collection_name: string
): Promise<MetadataPayload> {
  const { data, error } = await api
    .collections({ user_id })
    .metadata({ collection_name })
    .get();
  const empty: MetadataPayload = {
    error: "",
    metadata: {
      fields: {},
      mappings: {},
      field_display_types: {},
      length: 0,
      summary: "",
      name: "",
      named_vectors: [],
      vectorizer: { vectorizer: "", model: "" },
    },
  };
  if (error) return { ...empty, error: asApiError(error).message };
  if (!isRecord(data)) return { ...empty, error: "Malformed metadata" };
  return data as unknown as MetadataPayload;
}
