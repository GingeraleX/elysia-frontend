import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/domain/payloads";
import { asLocalEndpoint } from "@/lib/queries/config";
import { rec, strArray } from "@/lib/queries/narrow";

export async function createConfig(user_id: string | null | undefined): Promise<ConfigPayload> {
  if (!user_id) {
    return { error: "No user id", config: null, frontend_config: null, warnings: [] };
  }
  const { data, error } = await api.user.config({ user_id }).new.post({});
  if (error) {
    return { error: asApiError(error).message, config: null, frontend_config: null, warnings: [] };
  }
  if (!isRecord(data)) {
    return { error: "Malformed config", config: null, frontend_config: null, warnings: [] };
  }
  const body = rec(data);
  return {
    error: "",
    config: (body.config ?? null) as ConfigPayload["config"],
    frontend_config: (body.frontend_config ?? null) as ConfigPayload["frontend_config"],
    local_endpoint: asLocalEndpoint(body.local_endpoint),
    warnings: strArray(body.warnings),
  };
}
