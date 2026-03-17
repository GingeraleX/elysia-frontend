import { api } from "@/lib/eden";
import { edenMessage, isRecord } from "@/lib/queries/eden";
import { list, str } from "@/lib/queries/narrow";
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

/**
 * Shared payload → Collection mapper, used by both the tenant and guest lists.
 *
 * Takes the raw value and reads each row defensively: the two endpoints are
 * different routes with different return types, and the row used to be asserted
 * with `data as unknown as CollectionPayload` before being mapped anyway.
 */
function mapCollections(value: unknown): Collection[] {
  return list(isRecord(value) ? value.collections : undefined, asRawCollection).map((col) => {
    // Resolve embedding model: direct field → metadata_json fallback → "not recorded"
    let embedModel = col.embedder_model;
    const embedProvider = col.embedder_provider;
    if (!embedModel && col.metadata_json) {
      try {
        const meta =
          typeof col.metadata_json === "string"
            ? (JSON.parse(col.metadata_json) as unknown)
            : col.metadata_json;
        if (isRecord(meta) && typeof meta.embedder_model === "string") {
          embedModel = meta.embedder_model;
        }
      } catch {
        /* metadata is advisory: a broken blob must not hide the collection */
      }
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
      processed: col.processed || col.status === "analyzed",
      prompts: [] as string[],
      metadata_json:
        typeof col.metadata_json === "string"
          ? col.metadata_json
          : col.metadata_json
            ? JSON.stringify(col.metadata_json)
            : null,
    };
  });
}

/** One row, with the types the mapper relies on. */
function asRawCollection(value: unknown): RawCollection | null {
  if (!isRecord(value)) return null;
  return {
    name: str(value.name),
    display_name: str(value.display_name),
    weaviate_collection_name: str(value.weaviate_collection_name),
    total: typeof value.total === "number" ? value.total : undefined,
    record_count: typeof value.record_count === "number" ? value.record_count : undefined,
    embedder_model: str(value.embedder_model),
    embedder_provider: str(value.embedder_provider),
    vector_field: str(value.vector_field),
    processed: value.processed === true,
    status: str(value.status),
    metadata_json:
      typeof value.metadata_json === "string" || isRecord(value.metadata_json)
        ? value.metadata_json
        : null,
  };
}

/** What a list call produced: the rows, and why there are none when it failed. */
export interface CollectionsResult {
  collections: Collection[];
  /** Backend refusal, as the API named it (`tenant_mismatch`, `forbidden`, …). */
  error: string | null;
}

/**
 * The refusal code inside an Eden error body.
 *
 * Eden hands back `{ status, value }` and puts the parsed body in `value` — it is
 * *not* the returned value itself, and `error.message` is the stringified body
 * rather than the server's text. Reading it directly is how the workspace ended
 * up rendering `Collections are unavailable: [object Object]`. `edenMessage`
 * already encodes that shape (body's `error`/`message`/`detail`, then `HTTP
 * <status>`), so the reason the UI shows is the one the backend named.
 */
function refusalOf(error: unknown): string {
  return edenMessage(error) || "request_failed";
}

export async function getCollectionsResult(
  user_id: string | null | undefined,
): Promise<CollectionsResult> {
  if (!user_id) return { collections: [], error: null };
  const { data, error } = await api
    .collections({ user_id })
    .list.get({ headers: authHeaders() });
  if (error) return { collections: [], error: refusalOf(error) };
  if (!isRecord(data)) return { collections: [], error: null };
  return {
    collections: mapCollections(data),
    error: null,
  };
}

export async function getCollections(
  user_id: string | null | undefined,
): Promise<Collection[]> {
  return (await getCollectionsResult(user_id)).collections;
}

/**
 * Collections for guest mode.
 *
 * A guest has no tenant of its own — the device fingerprint it passes as a user
 * id is not in UserTenantRole — so the tenant-scoped list is always empty. The
 * showcase tenant's collections come from this endpoint instead.
 */
export async function getGuestCollectionsResult(): Promise<CollectionsResult> {
  const { data, error } = await api.guest.collections.get({
    headers: authHeaders(),
  });
  if (error) return { collections: [], error: refusalOf(error) };
  if (!isRecord(data)) return { collections: [], error: null };
  return {
    collections: mapCollections(data),
    error: null,
  };
}

export async function getGuestCollections(): Promise<Collection[]> {
  return (await getGuestCollectionsResult()).collections;
}
