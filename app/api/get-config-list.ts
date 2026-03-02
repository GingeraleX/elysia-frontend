import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigListPayload } from "@/app/types/payloads";

export async function getConfigList(
  user_id: string | null | undefined
): Promise<ConfigListPayload> {
  if (!user_id) return { error: "No user id", configs: [], warnings: [] };
  const { data, error } = await api.user.config({ user_id }).list.get({
    headers: { "Cache-Control": "no-cache, no-store, must-revalidate", Pragma: "no-cache" },
  });
  if (error) return { error: asApiError(error).message, configs: [], warnings: [] };
  if (!isRecord(data)) return { error: "Malformed config list", configs: [], warnings: [] };
  return data as unknown as ConfigListPayload;
}
