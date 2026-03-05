import { api } from "@/lib/eden";
import { asApiError, isRecord } from "@/lib/queries/eden";

export interface DeleteCollectionResult {
  status: string;
  message: string;
}

/**
 * Delete a Weaviate collection by name via the custom backend endpoint.
 */
export async function deleteCollection(
  collectionName: string
): Promise<DeleteCollectionResult> {
  const startTime = performance.now();
  try {
    const { data: payload, error } = await api.api.custom
      .delete({ collection_name: collectionName })
      .delete();
    const data: Record<string, unknown> = isRecord(payload)
      ? (payload as Record<string, unknown>)
      : {};

    if (error) {
      console.error(`[deleteCollection] Error: ${asApiError(error).message}`, data);
      return {
        status: "error",
        message:
          typeof data.message === "string"
            ? data.message
            : asApiError(error).message,
      };
    }

    return {
      status: typeof data.status === "string" ? data.status : "success",
      message: typeof data.message === "string" ? data.message : "",
    };
  } catch (error) {
    console.error("[deleteCollection] Error:", error);
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Unknown error",
    };
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `deleteCollection took ${(performance.now() - startTime).toFixed(2)}ms`
      );
    }
  }
}

