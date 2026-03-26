import { MappingTypesPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { list, mapOf, rec, str } from "@/lib/queries/narrow";

export async function getMappingTypes(): Promise<MappingTypesPayload> {
  const { data, error } = await api.collections.mapping_types.get();
  if (error) {
    return { error: asApiError(error).message, mapping_types: [] };
  }
  if (!isRecord(data)) {
    return { error: "Malformed mapping types", mapping_types: [] };
  }
  const body = rec(data);
  return {
    mapping_types: list(body.mapping_types, (entry) => {
      if (!isRecord(entry)) return null;
      return {
        name: str(entry.name),
        description: str(entry.description),
        fields: mapOf(entry.fields, (field) => (typeof field === "string" ? field : null)),
      };
    }),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
