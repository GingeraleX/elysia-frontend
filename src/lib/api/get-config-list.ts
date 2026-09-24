import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { ConfigListPayload } from "@/domain/payloads";
import { iso, list, rec, str, strArray } from "@/lib/queries/narrow";

export async function getConfigList(
  user_id: string | null | undefined,
): Promise<ConfigListPayload> {
  if (!user_id) return { error: "No user id", configs: [], warnings: [] };
  const { data, error } = await api.user.config({ user_id }).list.get({
    headers: { "Cache-Control": "no-cache, no-store, must-revalidate", Pragma: "no-cache" },
  });
  if (error) return { error: asApiError(error).message, configs: [], warnings: [] };
  if (!isRecord(data)) return { error: "Malformed config list", configs: [], warnings: [] };
  const body = rec(data);
  return {
    configs: list(body.configs, (entry) => {
      if (!isRecord(entry)) return null;
      return {
        config_id: str(entry.config_id),
        name: str(entry.name),
        last_update_time: iso(entry.last_update_time),
        default: entry.default === true,
      };
    }),
    warnings: strArray(body.warnings),
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
