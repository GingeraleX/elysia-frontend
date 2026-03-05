import { api } from "@/lib/eden";
import { asApiError } from "@/lib/queries/eden";
import { authHeaders } from "@/app/lib/auth-headers";
import { BasePayload } from "@/app/types/payloads";

/** Owner-only bulk wipe; requires an account, so it sends the shared headers. */
export async function deleteAllCollectionMetadata(
  user_id: string
): Promise<BasePayload> {
  const { error } = await api
    .collections({ user_id })
    .metadata.delete.all.delete({ headers: authHeaders() });
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
