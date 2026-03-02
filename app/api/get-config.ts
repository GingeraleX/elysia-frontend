import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/app/types/payloads";

/** The caller's active configuration; kept non-throwing for the settings form. */
export async function getConfig(
  user_id: string | null | undefined
): Promise<ConfigPayload> {
  if (!user_id) {
    return { error: "No user id", config: null, frontend_config: null, warnings: [] };
  }
  const { data, error } = await api.user.config({ user_id }).get();
  if (error) {
    return { error: asApiError(error).message, config: null, frontend_config: null, warnings: [] };
  }
  if (!isRecord(data)) {
    return { error: "Malformed config", config: null, frontend_config: null, warnings: [] };
  }
  return data as unknown as ConfigPayload;
}
