import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/domain/payloads";
import { asBackendConfig, asFrontendConfig, asLocalEndpoint } from "@/lib/queries/config";
import { rec, strArray } from "@/lib/queries/narrow";

/** The caller's active configuration; kept non-throwing for the settings form. */
export async function getConfig(user_id: string | null | undefined): Promise<ConfigPayload> {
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
  const body = rec(data);
  return {
    config: asBackendConfig(body.config),
    frontend_config: asFrontendConfig(body.frontend_config),
    local_endpoint: asLocalEndpoint(body.local_endpoint),
    warnings: strArray(body.warnings),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
