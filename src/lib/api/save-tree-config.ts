import { TreeConfigPayload } from "@/domain/payloads";
import type { Settings } from "@/domain/objects";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";
import { asBackendConfig } from "@/lib/queries/config";
import { rec } from "@/lib/queries/narrow";

/**
 * The agent configuration a conversation can override. Models, API keys and
 * connection settings are intentionally absent: they always come from Settings.
 *
 * `settings` is narrowed to the keys the chat panel owns, so widening it is a
 * deliberate edit here rather than something a caller can do by passing the
 * whole decoded config along.
 */
export type TreeAgentConfig = {
  style: string;
  agent_description: string;
  end_goal: string;
  branch_initialisation: string;
  settings?: Pick<Settings, "CROSS_SESSION_RECALL">;
};

export async function saveTreeConfig(
  user_id: string | null | undefined,
  conversation_id: string | null | undefined,
  agent_config: TreeAgentConfig,
): Promise<TreeConfigPayload> {
  if (!user_id || !conversation_id || !agent_config) {
    return { error: "No user id or agent config", config: null };
  }
  const { data, error } = await api.tree
    .config({ user_id })({ conversation_id })
    .post(agent_config);
  if (error) return { error: asApiError(error).message, config: null };
  if (!isRecord(data)) return { error: "Malformed tree config", config: null };
  const body = rec(data);
  return {
    config: asBackendConfig(body.config),
    overridden: typeof body.overridden === "boolean" ? body.overridden : undefined,
    ...(typeof body.error === "string" ? { error: body.error } : {}),
  };
}
