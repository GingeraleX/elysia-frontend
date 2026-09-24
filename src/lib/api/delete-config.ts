import { api } from "@/lib/eden";
import { asApiError, edenDelete } from "@/lib/queries/eden";
import { BasePayload } from "@/domain/payloads";

export async function deleteConfig(
  user_id: string | null | undefined,
  config_id: string | null,
): Promise<BasePayload> {
  if (!user_id || !config_id) return { error: "No user id or config id" };
  const { error } = await edenDelete(api.user.config({ user_id })({ config_id }));
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
