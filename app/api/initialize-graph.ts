import { GraphInitPayload } from "@/app/types/payloads";
import { host } from "@/app/components/host";

/**
 * Fetch the canonical graph for a conversation.
 *
 * Hits POST /init/tree — the path is unchanged, but its payload is now the graph
 * plus the preset id rather than the old nested base_tree. The graph is the
 * complete set of branches the agent could take, already localized server-side
 * from the Accept-Language header, and the flow view shows it before the first
 * turn routes. There is no client-side tree to mark up any more: traversal
 * arrives later as `graph` / `edge` socket messages and is stored per query.
 */
export async function initializeGraph(
  user_id: string,
  conversation_id: string,
  low_memory: boolean = false,
  locale?: string
): Promise<GraphInitPayload> {
  const startTime = performance.now();
  const failed = (error: string): GraphInitPayload => ({
    conversation_id,
    error,
    graph: null,
  });
  try {
    const response = await fetch(
      `${host}/init/tree/${user_id}/${conversation_id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Send the chosen UI language so the graph's node names localize the
          // same way the socket statuses do; the browser default is the fallback.
          ...(locale ? { "Accept-Language": locale } : {}),
        },
        body: JSON.stringify({
          low_memory: low_memory,
        }),
      }
    );

    if (!response.ok) {
      console.error(
        `Initializing graph failed! status: ${response.status}, error: ${response.statusText}`
      );
      return failed("Failed to initialize graph");
    }

    const data: GraphInitPayload = await response.json();

    if (data.graph == null) {
      return failed(data.error || "Failed to initialize graph");
    }

    return data;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return failed("Failed to initialize graph");
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `init/graph took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}
