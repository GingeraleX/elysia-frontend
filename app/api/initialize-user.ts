import { UserInitPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

export async function initializeUser(
  user_id: string
): Promise<UserInitPayload> {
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
  const { data, error } = await api.init.user({ user_id }).post({});
  if (error) {
    console.error(`Initializing user failed: ${asApiError(error).message}`);
    return failed;
  }
  if (!isRecord(data)) return failed;
  return data as unknown as UserInitPayload;
}
