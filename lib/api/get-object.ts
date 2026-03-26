import { CollectionDataPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { list, mapOf, rec } from "@/lib/queries/narrow";

/** One record, addressed by uuid inside a tenant's collection. */
export async function getObject(
  user_id: string,
  collection_name: string,
  uuid: string,
): Promise<CollectionDataPayload> {
  const { data, error } = await api
    .collections({ user_id })
    .get_object({ collection_name })({ uuid })
    .get({ headers: authHeaders() });
  if (error) {
    console.error(`Error fetching object: ${asApiError(error).message}`);
    return { properties: {}, items: [], error: "Error fetching object" };
  }
  if (!isRecord(data)) {
    return { properties: {}, items: [], error: "Malformed object" };
  }
  const body = rec(data);
  return {
    properties: mapOf(body.properties, (value) => (typeof value === "string" ? value : null)),
    items: list(body.items, (item) => (isRecord(item) ? item : null)),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
