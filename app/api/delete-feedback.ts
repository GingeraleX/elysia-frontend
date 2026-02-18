import { host } from "@/app/components/host";
import { BasePayload } from "@/app/types/payloads";
import { authHeaders } from "@/app/lib/auth-headers";

export async function deleteFeedback(
  user_id: string | null | undefined,
  conversation_id: string,
  query_id: string
): Promise<BasePayload> {
  const startTime = performance.now();
  try {
    if (!user_id) {
      return {
        error: "No user id",
      };
    }

    const response = await fetch(`${host}/feedback/remove`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        user_id,
        conversation_id,
        query_id,
      }),
    });

    if (!response.ok) {
      console.error(
        `Delete Feedback error! status: ${response.status} ${response.statusText}`
      );
      return {
        error: "Failed to delete feedback",
      };
    }

    const data: BasePayload = await response.json();
    return data;
  } catch (error) {
    console.error("Delete Feedback error:", error);
    return {
      error: "Failed to delete feedback",
    };
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `delete feedback took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}
