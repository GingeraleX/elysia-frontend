import { api } from "@/lib/eden";
import { BasePayload } from "@/app/types/payloads";

export async function setDefaultConfig(
  user_id: string | null | undefined
): Promise<BasePayload> {
  if (!user_id) return { error: "User ID is required" };
  const { error } = await api.api.default_config.post({ user_id });
  if (error) return { error: "Failed to set default config" };
  return { error: "" };
}
