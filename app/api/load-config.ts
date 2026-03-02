import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/app/types/payloads";

export async function loadConfig(
  user_id: string | null | undefined,
  config_id: string | null
): Promise<ConfigPayload> {
  if (!user_id || !config_id) {
    return { error: "No user id or config id", config: null, frontend_config: null, warnings: [] };
  }
  const { data, error } = await api
    .user.config({ user_id })({ config_id })
    .load.get();
  if (error) {
    return { error: asApiError(error).message, config: null, frontend_config: null, warnings: [] };
  }
  if (!isRecord(data)) {
    return { error: "Malformed config", config: null, frontend_config: null, warnings: [] };
  }
  return data as unknown as ConfigPayload;
}
