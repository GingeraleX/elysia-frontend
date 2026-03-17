import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/app/types/payloads";
import { asBackendConfig, asFrontendConfig } from "@/lib/queries/config";
import { rec, strArray } from "@/lib/queries/narrow";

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
  const body = rec(data);
  return {
    config: asBackendConfig(body.config),
    frontend_config: asFrontendConfig(body.frontend_config),
    warnings: strArray(body.warnings),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
