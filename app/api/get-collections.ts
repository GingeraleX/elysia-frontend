import { CollectionPayload } from "@/app/types/payloads";
import { host } from "@/app/components/host";
import { Collection } from "../types/objects";
import { authHeaders } from "@/app/lib/auth-headers";

/** Raw collection shape returned by the backend list endpoints — richer than the
 *  frontend `Collection`, which `mapCollections` normalises into. */
type RawCollection = {
  name?: string;
  display_name?: string;
  weaviate_collection_name?: string;
  total?: number;
  record_count?: number;
  embedder_model?: string;
  embedder_provider?: string;
  vector_field?: string;
  processed?: boolean;
  status?: string;
  metadata_json?: string | Record<string, unknown> | null;
};

/** Shared payload → Collection mapper, used by both the tenant and guest lists. */
function mapCollections(data: CollectionPayload): Collection[] {
  return (data.collections || []).map((col: RawCollection) => {
    // Resolve embedding model: direct field → metadata_json fallback → "not recorded"
    let embedModel: string = col.embedder_model || "";
    const embedProvider: string = col.embedder_provider || "";
    if (!embedModel && col.metadata_json) {
      try {
        const meta = typeof col.metadata_json === "string"
          ? JSON.parse(col.metadata_json)
          : col.metadata_json;
        if (meta?.embedder_model) embedModel = meta.embedder_model;
      } catch { /* ignore parse errors */ }
    }
    return {
      name: col.display_name || col.name || col.weaviate_collection_name || "Unknown Collection",
      total: col.total ?? col.record_count ?? 0,
      vectorizer: {
        fields: {},
        global: {
          named_vector: col.vector_field || "vector",
          vectorizer: embedProvider || "local",
          model: embedModel || "not recorded",
        },
      },
      processed: col.processed || col.status === "analyzed" || false,
      prompts: [],
      metadata_json:
        typeof col.metadata_json === "string"
          ? col.metadata_json
          : col.metadata_json
            ? JSON.stringify(col.metadata_json)
            : null,
    };
  });
}

export async function getCollections(
  user_id: string | null | undefined,
): Promise<Collection[]> {
  const startTime = performance.now();
  try {
    if (!user_id) {
      console.warn(`[getCollections] No user_id provided, returning empty array`);
      return [];
    }

    console.log(`[getCollections] Fetching collections for user_id: ${user_id}`);
    const response = await fetch(`${host}/collections/${user_id}/list`, {
      method: "GET",
      headers: authHeaders(),
    });

    if (!response.ok) {
      console.error(
        `[getCollections] Error! status: ${response.status} ${response.statusText}`,
      );
      return [];
    }

    const data: CollectionPayload = await response.json();
    console.log(`[getCollections] Response received:`, data);

    return mapCollections(data);
  } catch (error) {
    console.error("Get Collections error:", error);
    return [];
  } finally {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `collections/list took ${(performance.now() - startTime).toFixed(2)}ms`,
      );
    }
  }
}

/**
 * Collections for guest mode.
 *
 * A guest has no tenant of its own — the device fingerprint it passes as a
 * user id is not in UserTenantRole — so the tenant-scoped list is always empty.
 * This endpoint returns the showcase tenant's collections instead.
 */
export async function getGuestCollections(): Promise<Collection[]> {
  try {
    console.log(`[getCollections] Fetching guest showcase collections`);
    const response = await fetch(`${host}/guest/collections`, {
      method: "GET",
      headers: authHeaders(),
    });

    if (!response.ok) {
      console.error(
        `[getCollections] Guest list error! status: ${response.status} ${response.statusText}`,
      );
      return [];
    }

    const data: CollectionPayload = await response.json();
    console.log(`[getCollections] Guest response received:`, data);
    return mapCollections(data);
  } catch (error) {
    console.error("Get guest collections error:", error);
    return [];
  }
}
