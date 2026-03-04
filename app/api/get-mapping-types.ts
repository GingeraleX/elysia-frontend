import { MappingTypesPayload } from "../types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

export async function getMappingTypes(): Promise<MappingTypesPayload> {
  const { data, error } = await api.collections.mapping_types.get();
  if (error) {
    return { error: asApiError(error).message, mapping_types: [] };
  }
  if (!isRecord(data)) {
    return { error: "Malformed mapping types", mapping_types: [] };
  }
  return data as unknown as MappingTypesPayload;
}
