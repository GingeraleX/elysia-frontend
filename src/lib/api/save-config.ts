import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/domain/payloads";
import type { BackendConfig } from "@/domain/objects";
import { asBackendConfig, asFrontendConfig, asLocalEndpoint } from "@/lib/queries/config";
import { rec, strArray } from "@/lib/queries/narrow";

export async function saveConfig(
  user_id: string | null | undefined,
  backend_config: BackendConfig | null,
  frontend_config: unknown,
  default_config: boolean,
): Promise<ConfigPayload> {
  if (!user_id || !backend_config?.id) {
    return { error: "No user id or config id", config: null, frontend_config: null, warnings: [] };
  }
  const { data, error } = await api.user
    .config({ user_id })({ config_id: backend_config.id })
    .post({
      name: backend_config.name,
      config: backend_config,
      frontend_config,
      default: default_config,
    });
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
    local_endpoint: asLocalEndpoint(body.local_endpoint),
    warnings: strArray(body.warnings),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
