import { UserInitPayload } from "@/domain/payloads";
import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { asBackendConfig, asFrontendConfig } from "@/lib/queries/config";
import { rec } from "@/lib/queries/narrow";

export async function initializeUser(user_id: string): Promise<UserInitPayload> {
  const failed: UserInitPayload = {
    error: "Failed to initialize user",
    user_exists: false,
    config: null,
    frontend_config: null,
    correct_settings: {
      base_model: false,
      base_provider: false,
      complex_model: false,
      complex_provider: false,
      wcd_url: false,
      wcd_api_key: false,
    },
  };
  // The route provisions the caller's tree scaffolding, so it has to be answered
  // in the caller's own tenant: an uncredentialled request lands in the showcase.
  const { data, error } = await api.init.user({ user_id }).post({}, { headers: authHeaders() });
  if (error) {
    console.error(`Initializing user failed: ${asApiError(error).message}`);
    return failed;
  }
  if (!isRecord(data)) return failed;
  const body = rec(data);
  const correct = rec(body.correct_settings);
  return {
    user_exists: body.user_exists === true,
    config: asBackendConfig(body.config),
    frontend_config: asFrontendConfig(body.frontend_config),
    correct_settings: {
      base_model: correct.base_model === true,
      base_provider: correct.base_provider === true,
      complex_model: correct.complex_model === true,
      complex_provider: correct.complex_provider === true,
      wcd_url: correct.wcd_url === true,
      wcd_api_key: correct.wcd_api_key === true,
    },
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
