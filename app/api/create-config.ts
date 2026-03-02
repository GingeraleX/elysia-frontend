import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigPayload } from "@/app/types/payloads";

export async function createConfig(
  user_id: string | null | undefined
): Promise<ConfigPayload> {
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
  return {
    error: "",
    config: (data.config ?? null) as ConfigPayload["config"],
    frontend_config: (data.frontend_config ?? null) as ConfigPayload["frontend_config"],
    warnings: Array.isArray(data.warnings) ? (data.warnings as string[]) : [],
  };
}
