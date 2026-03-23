import { api } from "@/lib/eden";
import { asApiError } from "@/lib/queries/eden";
import { BasePayload } from "@/app/types/payloads";

export async function deleteConfig(
  user_id: string | null | undefined,
  config_id: string | null,
): Promise<BasePayload> {
  if (!user_id || !config_id) return { error: "No user id or config id" };
  const { error } = await api.user.config({ user_id })({ config_id }).delete();
  if (error) return { error: asApiError(error).message };
  return { error: "" };
}
