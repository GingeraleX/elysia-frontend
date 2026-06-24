import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/domain/payloads";
import { asBackendConfig, asFrontendConfig, asLocalEndpoint } from "@/lib/queries/config";
import { rec, strArray } from "@/lib/queries/narrow";
import { authHeaders } from "@/lib/auth-headers";

export async function loadConfig(
  user_id: string | null | undefined,
  config_id: string | null,
): Promise<ConfigPayload> {
  if (!user_id || !config_id) {
    return { error: "No user id or config id", config: null, frontend_config: null, warnings: [] };
  }
  // The load route is tenant-scoped: the tenant comes from the verified bearer
  // token, not from the `:user_id` in the path, so the call has to carry it.
  const { data, error } = await api.user.config({ user_id })({ config_id }).load.get({
    headers: authHeaders(),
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
