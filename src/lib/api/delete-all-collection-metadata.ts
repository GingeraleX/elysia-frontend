import { api } from "@/lib/eden";
import { asApiError, edenDelete } from "@/lib/queries/eden";
import { BasePayload } from "@/domain/payloads";

/** Owner-only bulk wipe; requires an account, so it sends the shared headers. */
export async function deleteAllCollectionMetadata(user_id: string): Promise<BasePayload> {
  const { error } = await edenDelete(api.collections({ user_id }).metadata.delete.all);
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
