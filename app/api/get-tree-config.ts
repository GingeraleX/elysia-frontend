import { TreeConfigPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { asBackendConfig } from "@/lib/queries/config";
import { rec } from "@/lib/queries/narrow";

/**
 * The agent configuration a conversation overrides.
 *
 * Read through Eden so a renamed route is a compile error; the payload is still
 * narrowed once here because the handler returns a bare Response.
 */
export async function getTreeConfig(
  user_id: string | null | undefined,
  conversation_id: string | null | undefined,
): Promise<TreeConfigPayload> {
  if (!user_id || !conversation_id) {
    return { error: "No user id or conversation id", config: null };
  }
  const { data, error } = await api.tree
    .config({ user_id })({ conversation_id })
    .get({ headers: { "Cache-Control": "no-cache, no-store, must-revalidate" } });
  if (error) return { error: asApiError(error).message, config: null };
  if (!isRecord(data)) return { error: "Malformed tree config", config: null };
  const body = rec(data);
  return {
    config: asBackendConfig(body.config),
    overridden: typeof body.overridden === "boolean" ? body.overridden : undefined,
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
