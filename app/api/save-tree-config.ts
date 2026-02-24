import { TreeConfigPayload } from "@/app/types/payloads";
import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

/**
 * The agent configuration a conversation can override. Models, API keys and
 * connection settings are intentionally absent: they always come from Settings.
 */
export type TreeAgentConfig = {
  style: string;
  agent_description: string;
  end_goal: string;
  branch_initialisation: string;
};

export async function saveTreeConfig(
  user_id: string | null | undefined,
  conversation_id: string | null | undefined,
  agent_config: TreeAgentConfig
): Promise<TreeConfigPayload> {
  if (!user_id || !conversation_id || !agent_config) {
    return { error: "No user id or agent config", config: null };
  }
  const { data, error } = await api
    .tree.config({ user_id })({ conversation_id })
    .post(agent_config);
  if (error) return { error: asApiError(error).message, config: null };
  if (!isRecord(data)) return { error: "Malformed tree config", config: null };
  return data as unknown as TreeConfigPayload;
}
