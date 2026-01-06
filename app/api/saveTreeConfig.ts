import { TreeConfigPayload } from "@/app/types/payloads";
import { host } from "@/app/components/host";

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
  const startTime = performance.now();
  try {
    if (!user_id || !conversation_id || !agent_config) {
      return {
        error: "No user id or agent config",
        config: null,
      };
    }

    const response = await fetch(
      `${host}/tree/config/${user_id}/${conversation_id}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(agent_config),
      }
    );

    if (!response.ok) {
      console.error(
        `Saving Tree Config error! status: ${response.status} ${response.statusText}`
      );
      return {
        error: `Saving Tree Config error! status: ${response.status} ${response.statusText}`,
        config: null,
      };
    }
    const data: TreeConfigPayload = await response.json();

    return data;
  } catch (error) {
    console.error("Saving Tree Config error:", error);
    return {
      error: error instanceof Error ? error.message : String(error),
      config: null,
    };
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `Saving Tree Config took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}
